using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using PrintlyServer.Data.Auth;

namespace PrintlyServer.Tests;

public class AuthTests(ServerFixture server)
{
    [Fact]
    public async Task UsersCannotMakeThemselvesAdmins()
    {
        var user = await server.SignUp();

        var response = await user.Client.PostAsync("auth/toggle-role", null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(Roles.User, await server.Database(db => db.Users.Where(u => u.Id == user.Id).Select(u => u.Role).SingleAsync()));
    }

    [Theory]
    [InlineData("environment")]
    [InlineData("swagger/index.html")]
    [InlineData("swagger/v1/swagger.json")]
    public async Task DebugEndpointsAreGoneInProduction(string path)
    {
        var admin = await server.SignUpAdmin();

        var response = await admin.Client.GetAsync(path, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Theory]
    [InlineData("https://evil.test/steal")]
    [InlineData("https://printly.test.evil.test/auth/callback")]
    [InlineData("https://printly.test@evil.test/")]
    [InlineData("http://printly.test/auth/callback")]
    [InlineData("//evil.test")]
    [InlineData("javascript:alert(1)")]
    public async Task GoogleSignInOnlyReturnsToTheApp(string returnUrl)
    {
        var client = server.Anonymous();
        var query = $"?returnUrl={Uri.EscapeDataString(returnUrl)}";

        var start = await client.GetAsync($"auth/google{query}", TestContext.Current.CancellationToken);
        var success = await client.GetAsync($"auth/google/success{query}", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, start.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, success.StatusCode);
    }

    [Fact]
    public async Task GoogleSignInAcceptsTheAppCallback()
    {
        var returnUrl = Uri.EscapeDataString($"{ServerFixture.AppUrl}/auth/callback");

        var response = await server
            .Anonymous()
            .GetAsync($"auth/google?returnUrl={returnUrl}", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal("accounts.google.com", response.Headers.Location!.Host);
        Assert.Contains(
            Uri.EscapeDataString($"{ServerFixture.AppUrl}/api/auth/google/callback"),
            response.Headers.Location.Query
        );
    }

    [Fact]
    public async Task RefreshTokensWorkOnce()
    {
        var user = await server.SignUp();
        var body = new { user.Tokens.RefreshToken };

        var responses = await Task.WhenAll(
            Enumerable.Range(0, 5).Select(_ => user.Client.PostAsJsonAsync("auth/refresh", body))
        );

        Assert.Single(responses, response => response.StatusCode == HttpStatusCode.OK);
    }

    [Fact]
    public async Task ReusingAnOldRefreshTokenEndsEverySession()
    {
        var user = await server.SignUp();
        var response = await user.Client.PostAsJsonAsync("auth/refresh", new { user.Tokens.RefreshToken }, TestContext.Current.CancellationToken);
        var next = await response.Content.ReadFromJsonAsync<Tokens>(TestContext.Current.CancellationToken);
        await server.Database(db =>
            db.RefreshTokens!.Where(rt => rt.UserId == user.Id && rt.RevokedAt != null)
                .ExecuteUpdateAsync(set => set.SetProperty(rt => rt.RevokedAt, DateTime.UtcNow.AddMinutes(-5)))
        );

        await user.Client.PostAsJsonAsync("auth/refresh", new { user.Tokens.RefreshToken }, TestContext.Current.CancellationToken);
        var stolen = await user.Client.PostAsJsonAsync("auth/refresh", new { next!.RefreshToken }, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, stolen.StatusCode);
    }

    [Fact]
    public async Task StoredRefreshTokensAreNotCredentials()
    {
        var user = await server.SignUp();
        var stored = await server.Database(db => db.RefreshTokens!.Where(rt => rt.UserId == user.Id).Select(rt => rt.Token).SingleAsync());

        var response = await user.Client.PostAsJsonAsync("auth/refresh", new { refreshToken = stored }, TestContext.Current.CancellationToken);

        Assert.NotEqual(user.Tokens.RefreshToken, stored);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task RefreshTokensIssuedBeforeHashingStillWork()
    {
        var user = await server.SignUp();
        await server.Save(
            new Data.Entities.RefreshToken { Token = $"legacy-{user.Id}", UserId = user.Id, ExpiresAt = DateTime.UtcNow.AddDays(1) }
        );

        var response = await user.Client.PostAsJsonAsync("auth/refresh", new { refreshToken = $"legacy-{user.Id}" }, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task BannedUsersLoseAccess()
    {
        var user = await server.SignUp();
        await server.Database(db => db.Users.Where(u => u.Id == user.Id).ExecuteUpdateAsync(set => set.SetProperty(u => u.IsBanned, true)));

        var request = await user.Client.GetAsync("user/profile", TestContext.Current.CancellationToken);
        var refresh = await user.Client.PostAsJsonAsync("auth/refresh", new { user.Tokens.RefreshToken }, TestContext.Current.CancellationToken);
        var login = await user.Client.PostAsJsonAsync("auth/login", new { user.Email, ServerFixture.Password }, TestContext.Current.CancellationToken);

        Assert.All([request, refresh, login], response => Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode));
    }

    [Fact]
    public async Task DemotedAdminsLoseAccessAtOnce()
    {
        var admin = await server.SignUpAdmin();
        Assert.Equal(HttpStatusCode.OK, (await admin.Client.GetAsync("orders", TestContext.Current.CancellationToken)).StatusCode);

        await server.Database(db => db.Users.Where(u => u.Id == admin.Id).ExecuteUpdateAsync(set => set.SetProperty(u => u.Role, Roles.User)));

        Assert.Equal(HttpStatusCode.Forbidden, (await admin.Client.GetAsync("orders", TestContext.Current.CancellationToken)).StatusCode);
    }

    [Fact]
    public async Task ChangingThePasswordEndsOtherSessions()
    {
        var user = await server.SignUp();
        const string password = "Battery-Staple-2";

        var response = await user.Client.PutAsJsonAsync(
            "user/password",
            new { currentPassword = ServerFixture.Password, newPassword = password },
            TestContext.Current.CancellationToken
        );
        var tokens = await response.Content.ReadFromJsonAsync<Tokens>(TestContext.Current.CancellationToken);
        var oldAccess = await user.Client.GetAsync("user/profile", TestContext.Current.CancellationToken);
        var oldRefresh = await user.Client.PostAsJsonAsync("auth/refresh", new { user.Tokens.RefreshToken }, TestContext.Current.CancellationToken);
        user.Client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens!.AccessToken);
        var current = await user.Client.GetAsync("user/profile", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, oldAccess.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, oldRefresh.StatusCode);
        Assert.Equal(HttpStatusCode.OK, current.StatusCode);
    }

    [Fact]
    public async Task SignInIsRateLimited()
    {
        var client = server.Anonymous();
        var statuses = new List<HttpStatusCode>();

        for (var i = 0; i < 12; i++)
        {
            var response = await client.PostAsJsonAsync("auth/login", new { email = $"{i}@example.com", password = "guess" }, TestContext.Current.CancellationToken);
            statuses.Add(response.StatusCode);
        }

        Assert.Equal(HttpStatusCode.Unauthorized, statuses[0]);
        Assert.Equal(HttpStatusCode.TooManyRequests, statuses[^1]);
    }

    [Fact]
    public async Task RegistrationRejectsBadInput()
    {
        var user = await server.SignUp();
        var client = server.Anonymous();

        var taken = await client.PostAsJsonAsync("auth/register", new { name = "A", user.Email, ServerFixture.Password }, TestContext.Current.CancellationToken);
        var weak = await client.PostAsJsonAsync("auth/register", new { name = "A", email = "weak@example.com", password = "short" }, TestContext.Current.CancellationToken);
        var invalid = await client.PostAsJsonAsync("auth/register", new { name = "A", email = "nope", ServerFixture.Password }, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Conflict, taken.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, weak.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
    }

    [Fact]
    public async Task UsersWithOrdersGetAReasonWhenTheyDeleteTheirAccount()
    {
        var user = await server.SignUp();
        await server.Save(new Data.Entities.Order { UserId = user.Id });

        var response = await user.Client.DeleteAsync("user/account", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task AvatarsMustBelongToTheUser()
    {
        var owner = await server.SignUp();
        var other = await server.SignUp();
        var asset = await server.Save(
            new Data.Entities.Asset { Name = "a.png", Type = "image/png", Hash = "x", Size = 1, UserId = owner.Id }
        );

        var response = await other.Client.PutAsJsonAsync("user/profile", new { avatarId = asset.Id }, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
