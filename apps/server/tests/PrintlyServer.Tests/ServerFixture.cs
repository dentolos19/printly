using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Net.Http.Headers;
using Npgsql;
using PrintlyServer.Data;
using PrintlyServer.Data.Auth;
using PrintlyServer.Data.Entities;
using PrintlyServer.Services;

[assembly: AssemblyFixture(typeof(PrintlyServer.Tests.ServerFixture))]

namespace PrintlyServer.Tests;

/// <summary>
/// Runs the server as production does, against the Compose services and a database that only exists for this run.
/// </summary>
public sealed class ServerFixture : WebApplicationFactory<Program>, IAsyncLifetime
{
    public const string AppUrl = "https://printly.test";
    public const string Password = "Correct-Horse-1";

    private const string AdminConnection =
        "Host=localhost;Port=5432;Username=printly;Password=printly;Database=main;Pooling=false";

    private readonly string _database = $"test_{Guid.NewGuid():N}";
    private int _address;

    public FakeModel Model { get; } = new();

    public FakeMeetings Meetings { get; } = new();

    public async ValueTask InitializeAsync()
    {
        await ExecuteAsync($"CREATE DATABASE {_database}");

        // The server reads these straight from the environment
        foreach (
            var (key, value) in new Dictionary<string, string>
            {
                ["APP_URL"] = AppUrl,
                ["AWS_ACCESS_KEY_ID"] = "printly",
                ["AWS_ENDPOINT_URL_S3"] = "http://localhost:9090",
                ["AWS_REGION"] = "us-east-2",
                ["AWS_S3_BUCKET"] = "main",
                ["AWS_S3_FORCE_PATH_STYLE"] = "true",
                ["AWS_SECRET_ACCESS_KEY"] = "printly",
                ["DATABASE_URL"] = $"postgresql://printly:printly@localhost:5432/{_database}",
                ["CLOUDFLARE_ACCOUNT_ID"] = "test",
                ["CLOUDFLARE_APP_TOKEN"] = "test",
                ["GOOGLE_CLIENT_ID"] = "test",
                ["GOOGLE_CLIENT_SECRET"] = "test",
                ["OPENROUTER_API_KEY"] = "test",
                ["OPENROUTER_IMAGE_MODEL"] = "test/image",
                ["OPENROUTER_MODEL"] = "test/text",
                ["OPENROUTER_REFERER"] = AppUrl,
                ["OPENROUTER_TITLE"] = "Printly (Test)",
                ["REALTIMEKIT_APP_ID"] = "test",
                ["RESEND_API_KEY"] = "test",
                ["SECRET_KEY"] = "a-test-secret-that-is-at-least-32-characters",
            }
        )
            Environment.SetEnvironmentVariable(key, value);

        _ = Server;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Production");
        builder.ConfigureLogging(logging => logging.ClearProviders());
        builder.ConfigureServices(services =>
        {
            // No test may reach a model, a meeting, or an inbox
            services.ConfigureHttpClientDefaults(http => http.ConfigurePrimaryHttpMessageHandler(() => Model));
            services.AddHttpClient<RealtimeKitClient>().ConfigurePrimaryHttpMessageHandler(() => Meetings);
            services.AddSingleton<IEmailService, SilentEmailService>();
        });
    }

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        NpgsqlConnection.ClearAllPools();
        await ExecuteAsync($"DROP DATABASE IF EXISTS {_database} WITH (FORCE)");
    }

    /// <summary>
    /// A client with its own IP address, so tests do not share a rate limit.
    /// </summary>
    public HttpClient Anonymous()
    {
        var client = CreateClient(
            new WebApplicationFactoryClientOptions
            {
                AllowAutoRedirect = false,
                BaseAddress = new Uri($"{AppUrl}/api/"),
            }
        );
        var address = Interlocked.Increment(ref _address);
        client.DefaultRequestHeaders.Add("X-Forwarded-For", $"10.0.{address / 256}.{address % 256}");
        return client;
    }

    public async Task<Account> SignUp(string role = Roles.User, string? name = null)
    {
        var email = $"{Guid.NewGuid():N}@example.com";
        var client = Anonymous();
        var registered = await client.PostAsJsonAsync("auth/register", new { name = name ?? "Test User", email, password = Password });
        registered.EnsureSuccessStatusCode();

        var id = await Database(database =>
        {
            var user = database.Users.Single(u => u.Email == email);
            user.Role = role;
            database.SaveChanges();
            return Task.FromResult(user.Id);
        });

        var tokens = await SignIn(client, email);
        return new Account(id, email, client, tokens);
    }

    public Task<Account> SignUpAdmin() => SignUp(Roles.Admin);

    public static async Task<Tokens> SignIn(HttpClient client, string email, string password = Password)
    {
        var response = await client.PostAsJsonAsync("auth/login", new { email, password });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return Tokens.From(response);
    }

    /// <summary>
    /// Refreshes with a token from any session, as someone who stole it would.
    /// </summary>
    public Task<HttpResponseMessage> Refresh(string refreshToken)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "auth/refresh");
        request.Headers.Add("Cookie", $"{SessionCookies.RefreshToken}={Uri.EscapeDataString(refreshToken)}");
        return Anonymous().SendAsync(request);
    }

    public async Task<T> Database<T>(Func<DatabaseContext, Task<T>> run)
    {
        await using var scope = Services.CreateAsyncScope();
        return await run(scope.ServiceProvider.GetRequiredService<DatabaseContext>());
    }

    /// <summary>
    /// Saves entities and returns the first one.
    /// </summary>
    public Task<T> Save<T>(T entity, params object[] others)
        where T : class =>
        Database(async database =>
        {
            database.Add(entity);
            database.AddRange(others);
            await database.SaveChangesAsync();
            return entity;
        });

    private static async Task ExecuteAsync(string sql)
    {
        await using var connection = new NpgsqlConnection(AdminConnection);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }

    private sealed class SilentEmailService : IEmailService
    {
        public Task SendUnreadDigestAsync(string toEmail, string userName, int unreadCount) => Task.CompletedTask;
    }
}

public sealed record Tokens(string AccessToken, string RefreshToken)
{
    public static Tokens From(HttpResponseMessage response)
    {
        var cookies = SetCookieHeaderValue.ParseList(response.Headers.GetValues("Set-Cookie").ToList());
        string Value(string name) => Uri.UnescapeDataString(cookies.Single(cookie => cookie.Name == name).Value.ToString());
        return new Tokens(Value(SessionCookies.AccessToken), Value(SessionCookies.RefreshToken));
    }
}

public sealed record Account(string Id, string Email, HttpClient Client, Tokens Tokens);

/// <summary>
/// Stands in for OpenRouter and counts the requests that would have cost money.
/// </summary>
public sealed class FakeModel : HttpMessageHandler
{
    private int _requests;

    public int Requests => _requests;

    public string Reply { get; set; } = "Hello.";

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Interlocked.Increment(ref _requests);
        LastBody = request.Content == null ? null : await request.Content.ReadAsStringAsync(cancellationToken);
        return new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = JsonContent.Create(new { choices = new[] { new { message = new { role = "assistant", content = Reply } } } }),
        };
    }

    public string? LastBody { get; private set; }
}

/// <summary>
/// Stands in for RealtimeKit and records what each request asked for.
/// </summary>
public sealed class FakeMeetings : HttpMessageHandler
{
    public ConcurrentQueue<(HttpMethod Method, string Path, JsonElement Body)> Requests { get; } = new();

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var path = request.RequestUri!.AbsolutePath.Split("/realtime/kit/test/")[1];
        Requests.Enqueue((request.Method, path, await request.Content!.ReadFromJsonAsync<JsonElement>(cancellationToken)));
        return new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = JsonContent.Create(new { success = true, data = new { id = Guid.NewGuid().ToString(), token = "meeting-token" } }),
        };
    }
}
