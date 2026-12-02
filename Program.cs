using Microsoft.AspNetCore.StaticFiles;
using PixelPet.Models;
using PixelPet.Services;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddSingleton<SaveService>();
builder.Services.AddResponseCompression();
builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
    policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

var port = Environment.GetEnvironmentVariable("PORT");
builder.WebHost.UseUrls(string.IsNullOrWhiteSpace(port)
    ? "http://0.0.0.0:5000"
    : $"http://0.0.0.0:{port}");

var app = builder.Build();
app.UseResponseCompression();
app.UseCors();
app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        // Code is always revalidated, so a new deploy reaches players straight away; pictures can be cached.
        var ext = Path.GetExtension(ctx.File.Name).ToLowerInvariant();
        var isCode = ext is ".html" or ".js" or ".css" or ".webmanifest";
        ctx.Context.Response.Headers.CacheControl = isCode ? "no-cache" : "public,max-age=604800";
    }
});

// Ids and game names come from the browser: reject anything silly before touching the disk.
static bool ValidId(string value, int max) => !string.IsNullOrWhiteSpace(value) && value.Length <= max;

app.MapGet("/health", () => Results.Ok(new { status = "healthy", game = "Arawkopotchi" }));

app.MapGet("/api/save/{playerId}", async (string playerId, SaveService saves) =>
    ValidId(playerId, 64) ? Results.Ok(await saves.LoadAsync(playerId)) : Results.BadRequest(new { error = "Invalid player id." }));

app.MapPost("/api/save/{playerId}", async (string playerId, PetSave save, SaveService saves) =>
    ValidId(playerId, 64) ? Results.Ok(await saves.SaveAsync(save, playerId)) : Results.BadRequest(new { error = "Invalid player id." }));

app.MapGet("/api/leaderboard/{game}", async (string game, SaveService saves) =>
    ValidId(game, 40) ? Results.Ok(await saves.GetLeaderboardAsync(game)) : Results.BadRequest(new { error = "Invalid game." }));

app.MapPost("/api/leaderboard/{game}", async (string game, ScoreEntry entry, SaveService saves) =>
    ValidId(game, 40) ? Results.Ok(await saves.AddScoreAsync(game, entry)) : Results.BadRequest(new { error = "Invalid game." }));

// POST, not GET: claiming changes data, and a GET can be fired by prefetching or link previews.
// `tz` is the browser's UTC offset in minutes (Manila = 480) so "a new day" means the player's own midnight.
app.MapPost("/api/daily-reward/{playerId}", async (string playerId, int? tz, SaveService saves) =>
    ValidId(playerId, 64) ? Results.Ok(await saves.ClaimDailyRewardAsync(playerId, tz ?? 0)) : Results.BadRequest(new { error = "Invalid player id." }));

app.MapFallbackToFile("index.html");
app.Run();
