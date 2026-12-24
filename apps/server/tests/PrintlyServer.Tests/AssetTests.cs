using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using PrintlyServer.Data.Entities;

namespace PrintlyServer.Tests;

public class AssetTests(ServerFixture server)
{
    private static readonly byte[] Png = Convert.FromBase64String(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
    );

    private sealed record AssetBody(Guid Id, string Type);

    private static async Task<AssetBody> Upload(HttpClient client, byte[] content, string name, string type, string? category = null)
    {
        var file = new ByteArrayContent(content);
        file.Headers.ContentType = new MediaTypeHeaderValue(type);
        using var form = new MultipartFormDataContent { { file, "file", name } };
        if (category != null)
            form.Add(new StringContent(category), "category");
        var response = await client.PostAsync("asset", form);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<AssetBody>())!;
    }

    [Theory]
    [InlineData("<!DOCTYPE html><html><body><script>alert(1)</script></body></html>", "page.png", "image/png")]
    [InlineData("<html><script>alert(1)</script></html>", "page.html", "text/html")]
    [InlineData("<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>", "a.svg", "image/svg+xml")]
    [InlineData("<?xml version=\"1.0\"?><svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>", "a.svg", "image/svg+xml")]
    public async Task UploadedPagesNeverRunOnTheAppOrigin(string content, string name, string type)
    {
        var user = await server.SignUp();
        var asset = await Upload(user.Client, Encoding.UTF8.GetBytes(content), name, type);

        var response = await server.Anonymous().GetAsync($"asset/{asset.Id}/file", TestContext.Current.CancellationToken);

        Assert.Equal("attachment", response.Content.Headers.ContentDisposition?.DispositionType);
        TestContext.Current.TestOutputHelper?.WriteLine(asset.Type);
    }

    [Fact]
    public async Task ImagesAreShownInline()
    {
        var user = await server.SignUp();
        var asset = await Upload(user.Client, Png, "a.png", "image/png");

        var response = await server.Anonymous().GetAsync($"asset/{asset.Id}/file", TestContext.Current.CancellationToken);

        Assert.Equal("image/png", response.Content.Headers.ContentType?.MediaType);
        Assert.Null(response.Content.Headers.ContentDisposition);
        Assert.Equal(Png, await response.Content.ReadAsByteArrayAsync(TestContext.Current.CancellationToken));
    }

    [Theory]
    [InlineData("bytes=0-3", HttpStatusCode.PartialContent)]
    [InlineData("bytes=nonsense", HttpStatusCode.OK)]
    [InlineData("bytes=5000-", HttpStatusCode.RequestedRangeNotSatisfiable)]
    public async Task RangesAreHandled(string range, HttpStatusCode expected)
    {
        var user = await server.SignUp();
        var asset = await Upload(user.Client, Png, "a.png", "image/png");
        using var request = new HttpRequestMessage(HttpMethod.Get, $"asset/{asset.Id}/file");
        request.Headers.TryAddWithoutValidation("Range", range);

        var response = await server.Anonymous().SendAsync(request, TestContext.Current.CancellationToken);

        Assert.Equal(expected, response.StatusCode);
    }

    [Fact]
    public async Task UsersCannotLabelFilesAsConversationAttachments()
    {
        var user = await server.SignUp();

        var asset = await Upload(user.Client, Png, "a.png", "image/png", $"conversation-{Guid.NewGuid()}");

        Assert.Equal(AssetCategory.User, await server.Database(async db => (await db.Assets.FindAsync(asset.Id))!.Category));
    }

    [Fact]
    public async Task ImprintPreviewsSkipThePaidCheckAndStayOutOfTheLibrary()
    {
        var user = await server.SignUp();

        var before = server.Model.Requests;
        await Upload(user.Client, Png, "imprint-preview.png", "image/png", AssetCategory.Preview);
        Assert.Equal(before, server.Model.Requests);
        Assert.Equal("[]", await user.Client.GetStringAsync("asset", TestContext.Current.CancellationToken));

        await Upload(user.Client, Png, "a.png", "image/png", AssetCategory.Cover);
        Assert.Equal(before + 1, server.Model.Requests);
    }

    [Fact]
    public async Task UsersCannotReadOrChangeEachOthersDesigns()
    {
        var owner = await server.SignUp();
        var other = await server.SignUp();
        var design = await server.Save(new Design { Name = "Mine", Data = "{}", UserId = owner.Id });

        var read = await other.Client.GetAsync($"design/{design.Id}", TestContext.Current.CancellationToken);
        var update = await other.Client.PutAsJsonAsync($"design/{design.Id}", new { name = "Theirs" }, TestContext.Current.CancellationToken);
        var delete = await other.Client.DeleteAsync($"design/{design.Id}", TestContext.Current.CancellationToken);

        Assert.All([read, update, delete], response => Assert.Equal(HttpStatusCode.NotFound, response.StatusCode));
    }

    [Fact]
    public async Task DesignsRejectInvalidData()
    {
        var user = await server.SignUp();

        var response = await user.Client.PostAsJsonAsync("design", new { name = "A", data = "not json" }, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task DesignCoversMustBeImages()
    {
        var user = await server.SignUp();
        var html = Convert.ToBase64String(Encoding.UTF8.GetBytes("<!DOCTYPE html><html><script>alert(1)</script></html>"));

        var response = await user.Client.PostAsJsonAsync(
            "design",
            new { name = "A", data = "{}", cover = $"data:image/png;base64,{html}" },
            TestContext.Current.CancellationToken
        );

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Contains("\"coverId\":null", await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task ImprintPreviewsMustBelongToTheUser()
    {
        var owner = await server.SignUp();
        var other = await server.SignUp();
        var asset = await Upload(owner.Client, Png, "a.png", "image/png");

        var response = await other.Client.PostAsJsonAsync("imprint", new { name = "A", data = "{}", previewId = asset.Id }, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
