using System.Net.Http.Headers;
using System.Text.Json;
using PrintlyServer.Data.Entities;

namespace PrintlyServer.Services;

/// <summary>
/// Manages the Cloudflare RealtimeKit meetings behind voice and video calls.
/// </summary>
public class RealtimeKitClient(HttpClient http, IConfiguration configuration)
{
    public bool IsConfigured { get; } =
        !string.IsNullOrEmpty(configuration["CLOUDFLARE_ACCOUNT_ID"])
        && !string.IsNullOrEmpty(configuration["CLOUDFLARE_APP_TOKEN"])
        && !string.IsNullOrEmpty(configuration["REALTIMEKIT_APP_ID"]);

    public static void Configure(IServiceProvider services, HttpClient http)
    {
        var configuration = services.GetRequiredService<IConfiguration>();
        var account = configuration["CLOUDFLARE_ACCOUNT_ID"];
        var app = configuration["REALTIMEKIT_APP_ID"];
        http.BaseAddress = new Uri($"https://api.cloudflare.com/client/v4/accounts/{account}/realtime/kit/{app}/");
        http.Timeout = TimeSpan.FromSeconds(15);
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Bearer",
            configuration["CLOUDFLARE_APP_TOKEN"]
        );
    }

    /// <summary>
    /// Creates a meeting and returns its ID.
    /// </summary>
    public async Task<string> CreateMeetingAsync(string title)
    {
        var meeting = await SendAsync(HttpMethod.Post, "meetings", new { title });
        return meeting.GetProperty("id").GetString()!;
    }

    /// <summary>
    /// Returns a token that lets someone join a meeting. Asking again for the same person replaces their token. The
    /// preset decides what they may send, so a voice call cannot turn into a video call.
    /// </summary>
    public async Task<string> CreateTokenAsync(string meetingId, string userId, string name, CallType type)
    {
        var participant = await SendAsync(
            HttpMethod.Post,
            $"meetings/{meetingId}/participants",
            new
            {
                custom_participant_id = userId,
                name,
                preset_name = type == CallType.Video ? "video_call" : "voice_call",
            }
        );
        return participant.GetProperty("token").GetString()!;
    }

    /// <summary>
    /// Removes everyone from a meeting and stops its tokens from working, which otherwise last for months.
    /// </summary>
    public Task EndMeetingAsync(string meetingId) =>
        SendAsync(HttpMethod.Patch, $"meetings/{meetingId}", new { status = "INACTIVE" });

    private async Task<JsonElement> SendAsync(HttpMethod method, string path, object body)
    {
        using var request = new HttpRequestMessage(method, path) { Content = JsonContent.Create(body) };
        using var response = await http.SendAsync(request);
        if (!response.IsSuccessStatusCode)
            throw new HttpRequestException($"RealtimeKit returned {(int)response.StatusCode}.", null, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<JsonElement>();
        return result.GetProperty("data");
    }
}
