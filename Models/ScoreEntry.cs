namespace PixelPet.Models;

public sealed class ScoreEntry
{
    public string Player { get; set; } = "Player";
    public int Score { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
