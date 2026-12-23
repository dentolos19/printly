using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PrintlyServer.Data.Entities;

namespace PrintlyServer.Tests;

public class CatalogTests(ServerFixture server)
{
    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    private Task<Product> CreateProduct() => server.Save(new Product { Name = "T-Shirt", BasePrice = 20 });

    private static MultipartFormDataContent File(string content, string name, string type)
    {
        var file = new ByteArrayContent(Encoding.UTF8.GetBytes(content));
        file.Headers.ContentType = new MediaTypeHeaderValue(type);
        return new MultipartFormDataContent { { file, "file", name } };
    }

    [Fact]
    public async Task VariantsAreUniqueWhateverTheirCase()
    {
        var admin = await server.SignUpAdmin();
        var product = await CreateProduct();

        var created = await admin.Client.PostAsJsonAsync("variants", new { productId = product.Id, size = 1, color = "Red" }, Cancel);
        var repeated = await admin.Client.PostAsJsonAsync("variants", new { productId = product.Id, size = 1, color = "red" }, Cancel);
        var other = await admin.Client.PostAsJsonAsync("variants", new { productId = product.Id, size = 1, color = "Blue" }, Cancel);

        Assert.Equal(HttpStatusCode.OK, created.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, repeated.StatusCode);
        var blue = (await other.Content.ReadFromJsonAsync<JsonElement>(Cancel)).GetProperty("id").GetGuid();
        var renamed = await admin.Client.PutAsJsonAsync($"variants/{blue}", new { color = "RED" }, Cancel);
        Assert.Equal(HttpStatusCode.Conflict, renamed.StatusCode);
        var found = await admin.Client.GetFromJsonAsync<JsonElement>($"variants?productId={product.Id}&color=RED", Cancel);
        Assert.Equal(1, found.GetArrayLength());
    }

    [Fact]
    public async Task OrderedProductsCannotBeDeleted()
    {
        var admin = await server.SignUpAdmin();
        var product = await CreateProduct();
        var variant = await server.Save(new ProductVariant { ProductId = product.Id, Size = ProductSize.M, Color = "Red" });
        var order = new Order { UserId = admin.Id };
        await server.Save(order, new OrderItem { OrderId = order.Id, VariantId = variant.Id, Quantity = 1, UnitPrice = 20, Subtotal = 20 });

        Assert.Equal(HttpStatusCode.Conflict, (await admin.Client.DeleteAsync($"products/{product.Id}", Cancel)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await admin.Client.DeleteAsync($"variants/{variant.Id}", Cancel)).StatusCode);
    }

    [Fact]
    public async Task ImagesAreJudgedByTheirContent()
    {
        var admin = await server.SignUpAdmin();
        var product = await CreateProduct();

        using var form = File("<html><script>alert(1)</script></html>", "a.png", "image/png");
        var response = await admin.Client.PostAsync($"products/{product.Id}/image", form, Cancel);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Theory]
    [InlineData("inventory")]
    [InlineData("inventory/low-stock")]
    [InlineData("inventory/total")]
    public async Task StockReportsAreForStaff(string path)
    {
        var user = await server.SignUp();

        Assert.Equal(HttpStatusCode.Unauthorized, (await server.Anonymous().GetAsync(path, Cancel)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await user.Client.GetAsync(path, Cancel)).StatusCode);
    }

    [Fact]
    public async Task StockIsAdjustedButNeverNegative()
    {
        var admin = await server.SignUpAdmin();
        var product = await CreateProduct();
        var variant = await server.Save(new ProductVariant { ProductId = product.Id, Size = ProductSize.M, Color = "Red" });
        await server.Save(new Inventory { VariantId = variant.Id, Quantity = 3, ReorderLevel = 0 });

        var tooMany = await admin.Client.PostAsJsonAsync($"inventory/variant/{variant.Id}/adjust", new { adjustment = -4 }, Cancel);
        var adjusted = await admin.Client.PostAsJsonAsync($"inventory/variant/{variant.Id}/adjust", new { adjustment = -2 }, Cancel);

        Assert.Equal(HttpStatusCode.BadRequest, tooMany.StatusCode);
        Assert.Equal(1, (await adjusted.Content.ReadFromJsonAsync<JsonElement>(Cancel)).GetProperty("quantity").GetInt32());
        Assert.Equal(1, await server.Database(d => d.Inventories.Where(i => i.VariantId == variant.Id).Select(i => i.Quantity).SingleAsync(Cancel)));
    }
}
