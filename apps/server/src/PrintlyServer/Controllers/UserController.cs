using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PrintlyServer.Controllers.Dtos;
using PrintlyServer.Data;
using PrintlyServer.Data.Auth;
using PrintlyServer.Data.Entities;
using PrintlyServer.Extensions;
using PrintlyServer.Services;

namespace PrintlyServer.Controllers;

[Route("user")]
[Authorize(Policy = Policies.LoggedIn)]
public class UserController(
    DatabaseContext database,
    IdentityService identityService,
    ILogger<UserController> logger,
    UserManager<User> userManager
) : BaseController(database)
{
    [HttpGet]
    [Route("profile")]
    public async Task<IActionResult> GetProfile()
    {
        var userId = User.GetUserId();
        if (userId == null)
            return Unauthorized();

        var user = await Context
            .Users.Include(u => u.Followers)
            .Include(u => u.Following)
            .FirstOrDefaultAsync(u => u.Id == userId);

        if (user == null)
            return NotFound();

        return Ok(
            new UserProfileResponse(
                user.Id,
                user.Email!,
                user.DisplayName,
                user.Bio,
                user.AvatarId,
                user.Location,
                user.Website,
                user.DateOfBirth,
                user.Role,
                user.PasswordHash != null,
                user.IsPrivate,
                user.Followers.Count,
                user.Following.Count,
                user.CreatedAt,
                user.UpdatedAt
            )
        );
    }

    [HttpPut]
    [Route("profile")]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileDto dto)
    {
        var userId = User.GetUserId();
        if (userId == null)
            return Unauthorized();

        var user = await Context.Users.FindAsync(userId);
        if (user == null)
            return NotFound();

        if (
            dto.AvatarId is { } avatarId
            && avatarId != user.AvatarId
            && !await Context.Assets.AnyAsync(a =>
                a.Id == avatarId && a.UserId == userId && !a.IsDeleted && a.Type.StartsWith("image/")
            )
        )
            return BadRequest("Avatar not found");

        user.DisplayName = dto.DisplayName ?? user.DisplayName;
        user.Bio = dto.Bio ?? user.Bio;
        user.AvatarId = dto.AvatarId ?? user.AvatarId;
        user.Location = dto.Location ?? user.Location;
        user.Website = dto.Website ?? user.Website;
        user.DateOfBirth = dto.RemoveDateOfBirth ? null : dto.DateOfBirth ?? user.DateOfBirth;
        if (dto.IsPrivate.HasValue)
            user.IsPrivate = dto.IsPrivate.Value;
        user.UpdatedAt = DateTime.UtcNow;

        await Context.SaveChangesAsync();

        return Ok(
            new UserProfileResponse(
                user.Id,
                user.Email!,
                user.DisplayName,
                user.Bio,
                user.AvatarId,
                user.Location,
                user.Website,
                user.DateOfBirth,
                user.Role,
                user.PasswordHash != null,
                user.IsPrivate,
                await Context.UserFollowers.CountAsync(f => f.FollowingId == userId),
                await Context.UserFollowers.CountAsync(f => f.FollowerId == userId),
                user.CreatedAt,
                user.UpdatedAt
            )
        );
    }

    [HttpPut]
    [Route("email")]
    public async Task<IActionResult> UpdateEmail([FromBody] UpdateEmailDto dto)
    {
        var userId = User.GetUserId();
        if (userId == null)
            return Unauthorized();

        var user = await userManager.FindByIdAsync(userId);
        if (user == null)
            return NotFound();

        // Guesses here count towards the same lockout as guesses at sign-in
        if (await identityService.GetUserWithPassword(user.Email!, dto.Password) == null)
            return BadRequest("Invalid password");

        var existingUser = await userManager.FindByEmailAsync(dto.NewEmail);
        if (existingUser != null)
            return BadRequest("Email already in use");

        user.Email = dto.NewEmail;
        user.UserName = dto.NewEmail;
        user.EmailConfirmed = false;
        user.UpdatedAt = DateTime.UtcNow;

        // Also saves the user and normalizes the new address
        var result = await userManager.UpdateSecurityStampAsync(user);
        if (!result.Succeeded)
            return BadRequest(result.Errors.First().Description);

        return Ok(await RestartSessions(user));
    }

    [HttpPut]
    [Route("password")]
    public async Task<IActionResult> UpdatePassword([FromBody] UpdatePasswordDto dto)
    {
        var userId = User.GetUserId();
        if (userId == null)
            return Unauthorized();

        var user = await userManager.FindByIdAsync(userId);
        if (user == null)
            return NotFound();

        if (await identityService.GetUserWithPassword(user.Email!, dto.CurrentPassword) == null)
            return BadRequest("Incorrect password.");

        var result = await userManager.ChangePasswordAsync(user, dto.CurrentPassword, dto.NewPassword);
        if (!result.Succeeded)
            return BadRequest(result.Errors.First().Description);

        return Ok(await RestartSessions(user));
    }

    /// <summary>
    /// Signs the user out everywhere, then gives this session new tokens.
    /// </summary>
    private async Task<AuthController.AuthResponse> RestartSessions(User user)
    {
        await identityService.RevokeAllRefreshTokens(user.Id);
        var (accessToken, refreshToken) = await identityService.GrantUserAccess(user);
        return new AuthController.AuthResponse(accessToken, refreshToken);
    }

    [HttpGet]
    [Route("{userId}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetPublicProfile(string userId)
    {
        var user = await Context
            .Users.Include(u => u.Followers)
            .Include(u => u.Following)
            .FirstOrDefaultAsync(u => u.Id == userId);

        if (user == null)
            return NotFound();

        var currentUserId = User.GetUserId();
        var isFollowing =
            currentUserId != null
            && await Context.UserFollowers.AnyAsync(f => f.FollowerId == currentUserId && f.FollowingId == userId);

        return Ok(
            new PublicUserProfileResponse(
                user.Id,
                user.DisplayName,
                user.Bio,
                user.AvatarId,
                user.Location,
                user.Website,
                user.IsPrivate,
                user.Followers.Count,
                user.Following.Count,
                isFollowing,
                user.CreatedAt
            )
        );
    }

    [HttpDelete]
    [Route("account")]
    public async Task<IActionResult> DeleteAccount()
    {
        var userId = User.GetUserId();
        if (userId == null)
            return Unauthorized();

        var user = await userManager.FindByIdAsync(userId);
        if (user == null)
            return NotFound();

        try
        {
            var result = await userManager.DeleteAsync(user);
            if (!result.Succeeded)
                return BadRequest(result.Errors.First().Description);
        }
        catch (DbUpdateException ex)
        {
            // Orders, refunds, comments, and conversations are records that keep their user
            logger.LogWarning(ex, "User {UserId} could not be deleted", userId);
            return Conflict(
                new
                {
                    message = "Accounts with orders, comments, or conversations cannot be deleted. Contact support for help.",
                }
            );
        }

        return Ok();
    }
}
