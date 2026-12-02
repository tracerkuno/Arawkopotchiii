namespace PixelPet.Models;

public sealed class PetSave
{
    public string PetName { get; set; } = "Mochi";
    public int Hunger { get; set; } = 78;
    public int Happiness { get; set; } = 92;
    public int Energy { get; set; } = 85;
    public int Hygiene { get; set; } = 90;
    public int Health { get; set; } = 100;
    public int Coins { get; set; } = 125;
    public int Day { get; set; } = 1;
    public int DayElapsedSeconds { get; set; } = 0;
    public int XP { get; set; }
    public int Level { get; set; } = 1;
    public int Journeys { get; set; }
    public List<string> OwnedItems { get; set; } = ["default"];
    public List<string> EquippedItems { get; set; } = [];
    public Dictionary<string, int> HighScores { get; set; } = new();

    /// <summary>Informational only (the browser overwrites it on every save).</summary>
    public DateTime LastLogin { get; set; } = DateTime.MinValue;

    /// <summary>
    /// The day the daily reward was last claimed. Owned by the server: client saves can never change it.
    /// (The old code reused LastLogin, which every autosave overwrote, so the reward could be missed or blocked.)
    /// </summary>
    public DateTime LastDailyClaim { get; set; } = DateTime.MinValue;

    public DateTime SavedAt { get; set; } = DateTime.UtcNow;
}
