using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using PrintlyServer.Data;
using PrintlyServer.Data.Auth;
using PrintlyServer.Data.Entities;

namespace PrintlyServer.Services;

public class IdentityService(IConfiguration configuration, DatabaseContext context, UserManager<User> userManager)
{
    /// <summary>
    /// Ties an access token to the user's security stamp, so changing the password or email ends every session.
    /// </summary>
    public const string StampClaim = "stamp";

    private const string TokenHashPrefix = "sha256:";

    // Two tabs can refresh with the same token at almost the same time. Later reuse means the token leaked.
    private static readonly TimeSpan RefreshReuseGrace = TimeSpan.FromMinutes(1);

    public static SymmetricSecurityKey CreateSigningKey(string? secret) =>
        new(SHA256.HashData(Encoding.UTF8.GetBytes(secret ?? string.Empty)));

    public static string HashStamp(string? securityStamp) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(securityStamp ?? string.Empty)))[..32];

    private static string HashToken(string token) =>
        TokenHashPrefix + Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    private string GenerateAccessToken(User user)
    {
        var credentials = new SigningCredentials(
            CreateSigningKey(configuration["SECRET_KEY"]),
            SecurityAlgorithms.HmacSha256
        );

        // Define claims accessible for the frontend
        var claims = new List<Claim>
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id),
            new Claim(JwtRegisteredClaimNames.Email, user.Email!),
            new Claim(
                JwtRegisteredClaimNames.Iat,
                DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString(System.Globalization.CultureInfo.InvariantCulture),
                ClaimValueTypes.Integer64
            ),
            new Claim(ClaimTypes.NameIdentifier, user.Id),
            new Claim(ClaimTypes.Email, user.Email!),
            new Claim(ClaimTypes.Role, user.Role),
            new Claim(StampClaim, HashStamp(user.SecurityStamp)),
        };

        var token = new JwtSecurityToken(
            claims: claims,
            expires: DateTime.UtcNow.AddDays(7),
            signingCredentials: credentials
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private string AddRefreshToken(string userId)
    {
        var token = Utilities.GenerateSecureToken();
        context.RefreshTokens!.Add(
            new RefreshToken
            {
                Token = HashToken(token),
                ExpiresAt = DateTime.UtcNow.AddDays(30),
                UserId = userId,
            }
        );
        return token;
    }

    /// <summary>
    /// Creates a user, or returns why Identity refused it.
    /// </summary>
    public async Task<(User? User, IdentityResult Result)> CreateUser(
        string email,
        string? password = null,
        string? displayName = null,
        bool emailConfirmed = false
    )
    {
        var user = new User
        {
            UserName = email,
            Email = email,
            EmailConfirmed = emailConfirmed,
            DisplayName = string.IsNullOrWhiteSpace(displayName) ? null : displayName.Trim(),
        };

        var userResult = string.IsNullOrEmpty(password)
            ? await userManager.CreateAsync(user)
            : await userManager.CreateAsync(user, password);

        if (!userResult.Succeeded)
            return (null, userResult);

        var roleResult = await userManager.AddToRoleAsync(user, Roles.User);

        if (!roleResult.Succeeded)
            throw new InvalidOperationException("Failed to assign role to user.");

        return (user, userResult);
    }

    /// <summary>
    /// Records that the owner of the address signed in. Whoever set the password before that never proved the address was
    /// theirs, so the password and every session made with it stop working.
    /// </summary>
    public async Task ConfirmEmail(User user)
    {
        if (user.EmailConfirmed)
            return;

        await using var transaction = await context.Database.BeginTransactionAsync();
        user.EmailConfirmed = true;
        var hadPassword = user.PasswordHash != null;
        var result = hadPassword ? await userManager.RemovePasswordAsync(user) : await userManager.UpdateAsync(user);
        if (!result.Succeeded)
            throw new InvalidOperationException("Failed to confirm the email address.");
        if (hadPassword)
            await RevokeAllRefreshTokens(user.Id);
        await transaction.CommitAsync();
    }

    public async Task<User?> GetUser(string email)
    {
        return await userManager.FindByEmailAsync(email);
    }

    /// <summary>
    /// Returns the user when the password is right. Repeated failures lock the account for a few minutes.
    /// </summary>
    public async Task<User?> GetUserWithPassword(string email, string password)
    {
        var user = await userManager.FindByEmailAsync(email);
        if (user == null || await userManager.IsLockedOutAsync(user))
            return null;

        if (!await userManager.CheckPasswordAsync(user, password))
        {
            await userManager.AccessFailedAsync(user);
            return null;
        }

        await userManager.ResetAccessFailedCountAsync(user);
        return user;
    }

    public async Task<(string AccessToken, string RefreshToken)> GrantUserAccess(User user)
    {
        var refreshToken = AddRefreshToken(user.Id);
        await context.SaveChangesAsync();
        return (GenerateAccessToken(user), refreshToken);
    }

    /// <summary>
    /// Exchanges a refresh token for a new pair. Each token works once, even when two requests arrive together.
    /// </summary>
    public async Task<(string AccessToken, string RefreshToken)?> RefreshUserAccess(string token)
    {
        var current = await FindRefreshToken(token);
        if (current == null || current.IsExpired || current.User.IsBanned)
            return null;

        if (current.RevokedAt is { } revokedAt)
        {
            if (current.ReplacedByToken != null && DateTime.UtcNow - revokedAt > RefreshReuseGrace)
                await RevokeAllRefreshTokens(current.UserId);
            return null;
        }

        await using var transaction = await context.Database.BeginTransactionAsync();

        var refreshToken = AddRefreshToken(current.UserId);
        var now = DateTime.UtcNow;
        var claimed = await context
            .RefreshTokens!.Where(rt => rt.Id == current.Id && rt.RevokedAt == null)
            .ExecuteUpdateAsync(set =>
                set.SetProperty(rt => rt.RevokedAt, now)
                    .SetProperty(rt => rt.ReplacedByToken, HashToken(refreshToken))
                    .SetProperty(rt => rt.UpdatedAt, now)
            );
        if (claimed == 0)
            return null;

        await context.SaveChangesAsync();
        await transaction.CommitAsync();

        return (GenerateAccessToken(current.User), refreshToken);
    }

    /// <summary>
    /// Revokes a refresh token. Returns false when it is unknown or no longer active.
    /// </summary>
    public async Task<bool> RevokeRefreshToken(string token)
    {
        var current = await FindRefreshToken(token);
        if (current is not { IsActive: true })
            return false;

        current.RevokedAt = DateTime.UtcNow;
        await context.SaveChangesAsync();
        return true;
    }

    public Task RevokeAllRefreshTokens(string userId)
    {
        var now = DateTime.UtcNow;
        return context
            .RefreshTokens!.Where(rt => rt.UserId == userId && rt.RevokedAt == null)
            .ExecuteUpdateAsync(set =>
                set.SetProperty(rt => rt.RevokedAt, now).SetProperty(rt => rt.UpdatedAt, now)
            );
    }

    private async Task<RefreshToken?> FindRefreshToken(string token)
    {
        // A stored hash is not a credential. Tokens issued before hashing are stored as they are until they expire.
        if (string.IsNullOrEmpty(token) || token.StartsWith(TokenHashPrefix, StringComparison.Ordinal))
            return null;

        var hash = HashToken(token);
        return await context
            .RefreshTokens!.Include(rt => rt.User)
            .FirstOrDefaultAsync(rt => rt.Token == hash || rt.Token == token);
    }
}
