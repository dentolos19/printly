using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using PrintlyServer.Data;
using PrintlyServer.Data.Auth;
using PrintlyServer.Data.Entities;
using PrintlyServer.Extensions;
using PrintlyServer.Services;

namespace PrintlyServer.Controllers;

[Route("auth")]
public class AuthController(
    DatabaseContext database,
    IConfiguration configuration,
    IHostEnvironment environment,
    IdentityService identityService,
    UserManager<User> userManager
) : BaseController(database)
{
    public const string GoogleEmailVerifiedClaim = "email_verified";

    public record RegisterDto(
        [Required][StringLength(50)] string Name,
        [Required][EmailAddress][StringLength(256)] string Email,
        [Required][StringLength(100)] string Password
    );

    public record LoginDto([Required] string Email, [Required] string Password);

    public record RefreshDto([Required] string RefreshToken);

    public record AuthResponse(string AccessToken, string RefreshToken);

    [HttpPost]
    [Route("register")]
    [EnableRateLimiting(RateLimits.SignIn)]
    public async Task<IActionResult> RegisterUser([FromBody] RegisterDto body)
    {
        var (user, result) = await identityService.CreateUser(body.Email, body.Password, body.Name);
        if (user != null)
            return Ok();

        // The username is the email address, so Identity reports a taken address twice.
        var taken = result.Errors.Any(error => error.Code is "DuplicateEmail" or "DuplicateUserName");
        return taken
            ? Conflict(new { message = "An account with this email address already exists." })
            : BadRequest(new { message = string.Join(" ", result.Errors.Select(error => error.Description)) });
    }

    [HttpPost]
    [Route("login")]
    [EnableRateLimiting(RateLimits.SignIn)]
    public async Task<IActionResult> LoginUser([FromBody] LoginDto body)
    {
        // Verify user credentials
        var user = await identityService.GetUserWithPassword(body.Email, body.Password);

        // Check if credentials are valid
        if (user == null || user.IsBanned)
            return Unauthorized();

        // Grant access token and generate refresh token
        var (accessToken, refreshToken) = await identityService.GrantUserAccess(user);

        return Ok(new AuthResponse(accessToken, refreshToken));
    }

    /// <summary>
    /// Confirms the session is still valid. Authentication already checks that the user exists and is not banned.
    /// </summary>
    [HttpGet]
    [Route("verify")]
    [Authorize]
    public IActionResult VerifyUser() => Ok();

    [HttpGet]
    [Route("google")]
    public async Task<IActionResult> LoginGoogle(
        [FromQuery] string returnUrl,
        [FromServices] IAuthenticationSchemeProvider schemes
    )
    {
        if (!IsAppUrl(returnUrl))
            return BadRequest();

        // Without Google credentials, the app shows that the sign-in failed
        if (await schemes.GetSchemeAsync(GoogleDefaults.AuthenticationScheme) == null)
            return Redirect(returnUrl);

        var url = Url.Action(nameof(LoginGoogleSuccess), "Auth", new { returnUrl }, HttpContext.Request.Scheme);
        var properties = new AuthenticationProperties { RedirectUri = url };
        return Challenge(properties, GoogleDefaults.AuthenticationScheme);
    }

    [HttpGet]
    [Route("google/success")]
    public async Task<IActionResult> LoginGoogleSuccess([FromQuery] string returnUrl)
    {
        if (!IsAppUrl(returnUrl))
            return BadRequest();

        // Authenticate the user with Google
        var result = await HttpContext.AuthenticateAsync(IdentityConstants.ExternalScheme);
        await HttpContext.SignOutAsync(IdentityConstants.ExternalScheme);

        // Only a verified address proves who owns the matching account
        var email = result.Principal?.FindFirstValue(ClaimTypes.Email);
        var verified = result.Principal?.FindFirstValue(GoogleEmailVerifiedClaim);
        if (!result.Succeeded || string.IsNullOrEmpty(email) || !bool.TryParse(verified, out var ok) || !ok)
            return Redirect(returnUrl);

        // Find or create the user
        var user = await identityService.GetUser(email);
        if (user == null)
        {
            var name = result.Principal!.FindFirstValue(ClaimTypes.Name);
            (user, _) = await identityService.CreateUser(
                email,
                displayName: name?[..Math.Min(name.Length, 50)],
                emailConfirmed: true
            );
        }

        if (user == null || user.IsBanned)
            return Redirect(returnUrl);

        await identityService.ConfirmEmail(user);

        // Grant access token and generate refresh token
        var (accessToken, refreshToken) = await identityService.GrantUserAccess(user);

        // Browsers never send the fragment to a server, so the tokens stay out of logs and referrers
        return Redirect(
            $"{returnUrl}#accessToken={Uri.EscapeDataString(accessToken)}&refreshToken={Uri.EscapeDataString(refreshToken)}"
        );
    }

    /// <summary>
    /// The return URL receives the session's tokens, so it may only be the app itself.
    /// </summary>
    private bool IsAppUrl(string returnUrl) =>
        Uri.TryCreate(returnUrl, UriKind.Absolute, out var url)
        && Uri.TryCreate(configuration["APP_URL"] ?? "http://localhost:3000", UriKind.Absolute, out var app)
        && url.GetLeftPart(UriPartial.Authority) == app.GetLeftPart(UriPartial.Authority)
        && string.IsNullOrEmpty(url.Fragment);

    [HttpPost]
    [Route("refresh")]
    [EnableRateLimiting(RateLimits.Session)]
    public async Task<IActionResult> RefreshToken([FromBody] RefreshDto body)
    {
        var tokens = await identityService.RefreshUserAccess(body.RefreshToken);
        return tokens is var (accessToken, refreshToken)
            ? Ok(new AuthResponse(accessToken, refreshToken))
            : Unauthorized();
    }

    [HttpPost]
    [Route("revoke")]
    [EnableRateLimiting(RateLimits.Session)]
    public async Task<IActionResult> RevokeToken([FromBody] RefreshDto body)
    {
        return await identityService.RevokeRefreshToken(body.RefreshToken) ? Ok() : BadRequest();
    }

    /// <summary>
    /// Switches the caller between the two roles, for development only.
    /// </summary>
    [HttpPost]
    [Route("toggle-role")]
    [Authorize]
    public async Task<IActionResult> ToggleRole()
    {
        if (!environment.IsDevelopment())
            return NotFound();

        var user = await userManager.GetUserAsync(User);
        if (user == null)
            return Unauthorized();

        // Get current roles
        var currentRoles = await userManager.GetRolesAsync(user);

        // Remove current role
        if (currentRoles.Any())
        {
            await userManager.RemoveFromRolesAsync(user, currentRoles);
        }

        // Toggle role between Admin and User
        var newRole = user.Role == Roles.Admin ? Roles.User : Roles.Admin;
        user.Role = newRole;

        // Add new role using UserManager
        await userManager.AddToRoleAsync(user, newRole);

        // Update user entity
        await userManager.UpdateAsync(user);

        return Ok(new { role = user.Role });
    }
}
