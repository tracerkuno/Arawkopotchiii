using System.Text.Json;
using PixelPet.Models;

namespace PixelPet.Services;

public sealed record DailyRewardResult(bool Claimed, int Coins, int TotalCoins, DateTime Date);

public sealed class SaveService
{
    public const int DailyRewardCoins = 50;
    private const int MaxCoins = 1_000_000;
    private const int MaxScore = 100_000;
    private const int MaxListItems = 64;
    private const int MaxLeaderboards = 40;

    private readonly string _dataDirectory;
    private readonly ILogger<SaveService> _log;
    private readonly SemaphoreSlim _gate = new(1, 1);
    private static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = true };

    public SaveService(IWebHostEnvironment env, ILogger<SaveService> log)
    {
        _log = log;
        _dataDirectory = Environment.GetEnvironmentVariable("DATA_DIR")
            ?? Path.Combine(env.ContentRootPath, "data");
        Directory.CreateDirectory(_dataDirectory);
    }

    private string SavePath(string playerId) => Path.Combine(_dataDirectory, $"save-{SafeKey(playerId)}.json");
    private string LeaderboardPath => Path.Combine(_dataDirectory, "leaderboards.json");

    public async Task<PetSave> LoadAsync(string playerId)
    {
        await _gate.WaitAsync();
        try { return await ReadSaveAsync(playerId); }
        finally { _gate.Release(); }
    }

    public async Task<PetSave> SaveAsync(PetSave save, string playerId)
    {
        Sanitize(save);
        await _gate.WaitAsync();
        try
        {
            // The client does not know (and must not set) the daily-claim day: keep the stored one.
            var existing = await ReadSaveAsync(playerId);
            save.LastDailyClaim = existing.LastDailyClaim;
            save.SavedAt = DateTime.UtcNow;
            await WriteAsync(SavePath(playerId), save);
            return save;
        }
        finally { _gate.Release(); }
    }

    /// <summary>
    /// Grants the daily reward once per calendar day. "Day" is the player's own day: the browser sends
    /// its UTC offset in minutes, so a player in Manila gets a new reward at local midnight, not at 08:00.
    /// The whole read-check-write happens under the lock, so two quick requests cannot both claim.
    /// </summary>
    public async Task<DailyRewardResult> ClaimDailyRewardAsync(string playerId, int utcOffsetMinutes = 0)
    {
        var today = DateTime.UtcNow.AddMinutes(Math.Clamp(utcOffsetMinutes, -14 * 60, 14 * 60)).Date;
        await _gate.WaitAsync();
        try
        {
            var save = await ReadSaveAsync(playerId);
            if (save.LastDailyClaim.Date >= today) return new(false, 0, save.Coins, today);

            save.Coins = Math.Min(MaxCoins, save.Coins + DailyRewardCoins);
            save.LastDailyClaim = today;
            // SavedAt is deliberately untouched: claiming a reward must not make an older server copy look newer than the browser's.
            await WriteAsync(SavePath(playerId), save);
            return new(true, DailyRewardCoins, save.Coins, today);
        }
        finally { _gate.Release(); }
    }

    public async Task<List<ScoreEntry>> GetLeaderboardAsync(string game)
    {
        await _gate.WaitAsync();
        try
        {
            var all = await ReadAsync<Dictionary<string, List<ScoreEntry>>>(LeaderboardPath) ?? new();
            return all.GetValueOrDefault(SafeKey(game), []).OrderByDescending(x => x.Score).Take(10).ToList();
        }
        finally { _gate.Release(); }
    }

    public async Task<List<ScoreEntry>> AddScoreAsync(string game, ScoreEntry entry)
    {
        await _gate.WaitAsync();
        try
        {
            var all = await ReadAsync<Dictionary<string, List<ScoreEntry>>>(LeaderboardPath) ?? new();
            var key = SafeKey(game);
            if (!all.ContainsKey(key))
            {
                if (all.Count >= MaxLeaderboards) return [];          // stop made-up game names from growing the file forever
                all[key] = [];
            }
            var name = (entry.Player ?? "").Trim();
            entry.Player = name.Length == 0 ? "Player" : name[..Math.Min(20, name.Length)];
            entry.Score = Math.Clamp(entry.Score, 0, MaxScore);
            entry.CreatedAt = DateTime.UtcNow;                         // never trust a client-supplied timestamp
            all[key].Add(entry);
            all[key] = all[key].OrderByDescending(x => x.Score).Take(10).ToList();
            await WriteAsync(LeaderboardPath, all);
            return all[key];
        }
        finally { _gate.Release(); }
    }

    // ---- helpers (callers hold the lock) -------------------------------------------------------------

    private async Task<PetSave> ReadSaveAsync(string playerId)
    {
        var path = SavePath(playerId);
        if (!File.Exists(path)) return new PetSave { SavedAt = DateTime.MinValue };
        try { return await ReadAsync<PetSave>(path) ?? new PetSave { SavedAt = DateTime.MinValue }; }
        catch (JsonException ex)
        {
            // A half-written or hand-edited file used to make every request for this player fail with a 500.
            _log.LogWarning(ex, "Corrupt save {Path}; keeping a copy and starting fresh.", path);
            File.Move(path, $"{path}.corrupt-{DateTime.UtcNow:yyyyMMddHHmmss}", overwrite: true);
            return new PetSave { SavedAt = DateTime.MinValue };
        }
    }

    private static void Sanitize(PetSave save)
    {
        var name = (save.PetName ?? "").Trim();
        save.PetName = name.Length == 0 ? "Mochi" : name[..Math.Min(20, name.Length)];
        save.Hunger = Clamp(save.Hunger); save.Happiness = Clamp(save.Happiness);
        save.Energy = Clamp(save.Energy); save.Hygiene = Clamp(save.Hygiene); save.Health = Clamp(save.Health);
        save.Coins = Math.Clamp(save.Coins, 0, MaxCoins);
        save.Day = Math.Clamp(save.Day, 1, 7);
        save.DayElapsedSeconds = Math.Clamp(save.DayElapsedSeconds, 0, 7 * 60);
        save.XP = Math.Max(0, save.XP);
        save.Level = Math.Max(1, save.XP / 100 + 1);
        save.Journeys = Math.Clamp(save.Journeys, 0, 10_000);
        save.OwnedItems = CleanList(save.OwnedItems, "default");
        save.EquippedItems = CleanList(save.EquippedItems);
        save.HighScores = (save.HighScores ?? new())
            .Where(kv => !string.IsNullOrWhiteSpace(kv.Key))
            .Take(MaxLeaderboards)
            .ToDictionary(kv => kv.Key.Length > 40 ? kv.Key[..40] : kv.Key, kv => Math.Clamp(kv.Value, 0, MaxScore));
    }

    private static List<string> CleanList(List<string>? items, string? ensure = null)
    {
        var list = (items ?? []).Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s.Length > 32 ? s[..32] : s)
            .Distinct().Take(MaxListItems).ToList();
        if (ensure is not null && !list.Contains(ensure)) list.Insert(0, ensure);
        return list;
    }

    private static int Clamp(int value) => Math.Clamp(value, 0, 100);

    private static string SafeKey(string? value)
    {
        var safe = new string((value ?? "").Where(char.IsLetterOrDigit).Take(48).ToArray()).ToLowerInvariant();
        return string.IsNullOrWhiteSpace(safe) ? "guest" : safe;
    }

    private static async Task<T?> ReadAsync<T>(string path) =>
        File.Exists(path) ? JsonSerializer.Deserialize<T>(await File.ReadAllTextAsync(path), JsonOptions) : default;

    // Write to a temp file and move it into place, so a crash mid-write can no longer corrupt a save.
    private static async Task WriteAsync<T>(string path, T value)
    {
        var temp = path + ".tmp";
        await File.WriteAllTextAsync(temp, JsonSerializer.Serialize(value, JsonOptions));
        File.Move(temp, path, overwrite: true);
    }
}
