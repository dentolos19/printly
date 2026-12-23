using Microsoft.AspNetCore.Identity;
using PrintlyServer.Data.Auth;

namespace PrintlyServer.Data.Entities;

public class User : IdentityUser
{
    public List<RefreshToken> RefreshTokens { get; set; } = [];
    public string Role { get; set; } = Roles.User;

    // Profile fields
    public string? DisplayName { get; set; }

    /// <summary>
    /// The name other people see. The username is the email address, so it is never the fallback.
    /// </summary>
    public string PublicName => string.IsNullOrWhiteSpace(DisplayName) ? $"User {Id[..6]}" : DisplayName;

    /// <summary>
    /// The name staff see, which falls back to the email address so they can tell customers apart.
    /// </summary>
    public string ContactName => string.IsNullOrWhiteSpace(DisplayName) ? Email ?? PublicName : DisplayName;

    public string? Bio { get; set; }
    public Guid? AvatarId { get; set; }
    public Asset? Avatar { get; set; }
    public string? Location { get; set; }
    public string? Website { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Privacy
    public bool IsPrivate { get; set; }

    // Moderation
    public bool IsBanned { get; set; }
    public string? BanReason { get; set; }

    // Email notification tracking
    // Set to true when we send a digest email, reset to false when user reads notifications
    public bool UnreadEmailSent { get; set; }
    public ICollection<UserFollower> Followers { get; set; } = new List<UserFollower>();
    public ICollection<UserFollower> Following { get; set; } = new List<UserFollower>();
}
