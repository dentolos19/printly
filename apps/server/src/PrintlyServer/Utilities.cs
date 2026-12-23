using System.Security.Cryptography;
using MimeDetective;
using MimeDetective.Definitions;

namespace PrintlyServer;

public static class Utilities
{
    private static readonly Lazy<IContentInspector> Inspector = new(() =>
        new ContentInspectorBuilder { Definitions = DefaultDefinitions.All() }.Build()
    );

    public static string GetContentType(Stream stream, string defaultType = "application/octet-stream")
    {
        var contentType = Inspector
            .Value.Inspect(stream)
            .ByMimeType()
            .FirstOrDefault()
            ?.MimeType;
        return contentType ?? defaultType;
    }

    /// <summary>
    /// Whether a browser can show the type from the app's origin without running anything in it.
    /// </summary>
    public static bool IsSafeInline(string contentType) =>
        contentType == "application/pdf"
        || contentType.StartsWith("audio/", StringComparison.Ordinal)
        || contentType.StartsWith("video/", StringComparison.Ordinal)
        || (contentType.StartsWith("image/", StringComparison.Ordinal) && !contentType.Contains("svg"));

    public static string ComputeHash(Stream stream)
    {
        // Reset stream position
        stream.Seek(0, SeekOrigin.Begin);

        // Compute hash using SHA256
        using var sha256 = SHA256.Create();
        var hashBytes = sha256.ComputeHash(stream);

        // Convert hash to hexadecimal string
        return Convert.ToHexStringLower(hashBytes);
    }

    public static string GenerateSecureToken()
    {
        var token = new byte[64];

        // Generate secure random bytes
        using var generator = RandomNumberGenerator.Create();
        generator.GetBytes(token);

        // Convert and return as string
        return Convert.ToBase64String(token);
    }
}
