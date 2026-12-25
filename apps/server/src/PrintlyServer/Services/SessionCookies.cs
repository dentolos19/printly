using System.Text.Json;
using PrintlyServer.Data.Entities;

namespace PrintlyServer.Services;

/// <summary>
/// Everything a sign-in gives the browser.
/// </summary>
public sealed record UserAccess(User User, string AccessToken, string RefreshToken);

/// <summary>
/// Keeps the browser's session in cookies. Scripts cannot read the two tokens, so a script injected into a page cannot
/// take them elsewhere. See decision 0009.
/// </summary>
public static class SessionCookies
{
    public const string AccessToken = "printly.accessToken";
    public const string RefreshToken = "printly.refreshToken";

    /// <summary>
    /// Tells the app who is signed in. It grants nothing, so scripts may read it.
    /// </summary>
    public const string Session = "printly.session";

    // Images and pages load without the tokens, which only the API and its sign-in routes need
    private const string AccessPath = "/api";
    private const string RefreshPath = "/api/auth";

    public static void SetSession(this HttpResponse response, UserAccess access)
    {
        var now = DateTimeOffset.UtcNow;
        var session = JsonSerializer.Serialize(
            new
            {
                id = access.User.Id,
                email = access.User.Email,
                role = access.User.Role,
                issuedAt = now.ToUnixTimeSeconds(),
                expiresAt = (now + IdentityService.AccessLifetime).ToUnixTimeSeconds(),
                // Tells two sessions apart, even when both started in the same second
                version = Guid.NewGuid(),
            }
        );

        response.Cookies.Append(
            AccessToken,
            access.AccessToken,
            Options(response, AccessPath, true, IdentityService.AccessLifetime)
        );
        response.Cookies.Append(
            RefreshToken,
            access.RefreshToken,
            Options(response, RefreshPath, true, IdentityService.RefreshLifetime)
        );
        response.Cookies.Append(Session, session, Options(response, "/", false, IdentityService.RefreshLifetime));
    }

    public static void ClearSession(this HttpResponse response)
    {
        response.Cookies.Delete(AccessToken, Options(response, AccessPath, true));
        response.Cookies.Delete(RefreshToken, Options(response, RefreshPath, true));
        response.Cookies.Delete(Session, Options(response, "/", false));
    }

    private static CookieOptions Options(HttpResponse response, string path, bool httpOnly, TimeSpan? maxAge = null) =>
        new()
        {
            HttpOnly = httpOnly,
            MaxAge = maxAge,
            Path = path,
            SameSite = SameSiteMode.Strict,
            Secure = response.HttpContext.Request.IsHttps,
        };
}
