namespace PrintlyServer.Extensions;

/// <summary>
/// Names of the rate limit policies and how many requests each allows. Signed-in callers are counted per user, everyone
/// else per IP address.
/// </summary>
public static class RateLimits
{
    /// <summary>Signing in and registering.</summary>
    public const string SignIn = "sign-in";

    /// <summary>Refreshing and revoking tokens.</summary>
    public const string Session = "session";

    /// <summary>Text generation, which costs a little.</summary>
    public const string Text = "text";

    /// <summary>Image generation, which costs much more.</summary>
    public const string Image = "image";

    /// <summary>Counting views of a post, which anyone can do without signing in.</summary>
    public const string View = "view";

    /// <summary>File uploads, which are stored and may be checked by a model.</summary>
    public const string Upload = "upload";

    public static readonly IReadOnlyDictionary<string, int> PerMinute = new Dictionary<string, int>
    {
        [SignIn] = 10,
        [Session] = 60,
        [Text] = 20,
        [Image] = 5,
        [Upload] = 30,
        [View] = 60,
    };

    public static readonly IReadOnlyDictionary<string, int> PerDay = new Dictionary<string, int>
    {
        [Text] = 300,
        [Image] = 50,
        [Upload] = 500,
    };
}
