using System.Net.Http.Headers;
using System.Text.Json;

namespace PrintlyServer.Services;

/// <summary>
/// Sends chat completions to OpenRouter.
/// </summary>
public class OpenRouterClient(HttpClient http, IConfiguration configuration)
{
    // The most a model may think before it answers. It counts toward max_tokens, so requests add it on top.
    public const int ReasoningTokens = 2000;

    public static readonly object Reasoning = new { max_tokens = ReasoningTokens };

    public string Model { get; } = configuration["OPENROUTER_MODEL"] ?? "openrouter/auto";

    public string ImageModel { get; } = configuration["OPENROUTER_IMAGE_MODEL"] ?? "google/gemini-2.5-flash-image";

    public static void Configure(IServiceProvider services, HttpClient http)
    {
        var configuration = services.GetRequiredService<IConfiguration>();
        http.BaseAddress = new Uri("https://openrouter.ai/api/v1/");
        http.Timeout = TimeSpan.FromMinutes(2);
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Bearer",
            configuration["OPENROUTER_API_KEY"]
        );
        http.DefaultRequestHeaders.Add("X-OpenRouter-Title", configuration["OPENROUTER_TITLE"] ?? "Printly");
        http.DefaultRequestHeaders.Add("HTTP-Referer", configuration["OPENROUTER_REFERER"] ?? "https://dennise.me");
    }

    /// <summary>
    /// Returns the message of the first choice.
    /// </summary>
    public async Task<JsonElement> CompleteAsync(object request, TimeSpan? timeout = null)
    {
        using var cancellation = new CancellationTokenSource(timeout ?? Timeout.InfiniteTimeSpan);
        using var response = await http.PostAsJsonAsync("chat/completions", request, cancellation.Token);

        // The body can repeat the prompt, so only the status goes into the exception
        if (!response.IsSuccessStatusCode)
            throw new HttpRequestException($"OpenRouter returned {(int)response.StatusCode}.", null, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>(cancellation.Token);
        return body.GetProperty("choices")[0].GetProperty("message");
    }

    /// <summary>
    /// Returns the text of the first choice.
    /// </summary>
    public async Task<string> CompleteTextAsync(object request, TimeSpan? timeout = null)
    {
        var message = await CompleteAsync(request, timeout);
        return message.GetProperty("content").GetString() ?? string.Empty;
    }

    /// <summary>
    /// Parses a reply that should be JSON, with or without the Markdown fence some models add.
    /// </summary>
    public static JsonElement ParseJson(string content)
    {
        content = content.Trim();
        var firstLine = content.IndexOf('\n');
        if (content.StartsWith("```", StringComparison.Ordinal) && firstLine >= 0)
        {
            var end = content.LastIndexOf("```", StringComparison.Ordinal);
            content = content[(firstLine + 1)..(end > firstLine ? end : content.Length)];
        }

        return JsonSerializer.Deserialize<JsonElement>(content);
    }
}
