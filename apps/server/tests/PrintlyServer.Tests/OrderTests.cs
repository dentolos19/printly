using System.Text.Json;
using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using PrintlyServer.Data.Entities;

namespace PrintlyServer.Tests;

public class OrderTests(ServerFixture server)
{
    private const decimal Price = 20m;

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private sealed record OrderBody(Guid Id, OrderStatus Status, decimal TotalAmount);

    private sealed record RefundBody(Guid Id);

    private async Task<ProductVariant> CreateVariant(int stock)
    {
        var product = new Product { Name = "T-Shirt", BasePrice = Price, IsActive = true };
        var variant = new ProductVariant { ProductId = product.Id, Size = ProductSize.M, Color = "Red" };
        await server.Save(product, variant, new Inventory { VariantId = variant.Id, Quantity = stock, ReorderLevel = 0 });
        return variant;
    }

    private Task<int> Stock(ProductVariant variant) =>
        server.Database(db => db.Inventories.Where(i => i.VariantId == variant.Id).Select(i => i.Quantity).SingleAsync());

    private Task<OrderStatus> Status(Guid orderId) =>
        server.Database(db => db.Orders.Where(o => o.Id == orderId).Select(o => o.Status).SingleAsync());

    private static Task<HttpResponseMessage> Order(Account user, ProductVariant variant, int quantity = 1) =>
        user.Client.PostAsJsonAsync("orders", new { items = new[] { new { variantId = variant.Id, quantity } } });

    private static async Task<OrderBody> PlaceOrder(Account user, ProductVariant variant, int quantity = 1)
    {
        var response = await Order(user, variant, quantity);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<OrderBody>())!;
    }

    private async Task<OrderBody> PlacePaidOrder(Account user, OrderStatus status = OrderStatus.Paid)
    {
        var order = await PlaceOrder(user, await CreateVariant(5));
        await user.Client.PostAsJsonAsync("payments/checkout", new { orderId = order.Id });
        var paymentId = await server.Database(db => db.Payments.Where(p => p.OrderId == order.Id).Select(p => p.Id).SingleAsync());
        var response = await user.Client.PostAsync($"payments/{paymentId}/complete", null);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await server.Database(db => db.Orders.Where(o => o.Id == order.Id).ExecuteUpdateAsync(set => set.SetProperty(o => o.Status, status)));
        return order;
    }

    private static async Task<RefundBody> RequestRefund(Account user, OrderBody order)
    {
        var response = await user.Client.PostAsJsonAsync("refunds", new { orderId = order.Id, requestedAmount = 5, reason = 11 });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<RefundBody>())!;
    }

    [Fact]
    public async Task OrderListsNameAndCountWhatWasOrdered()
    {
        var user = await server.SignUp();
        await PlaceOrder(user, await CreateVariant(5), 3);

        var orders = await user.Client.GetFromJsonAsync<JsonElement>("orders/my", Cancellation);

        var order = Assert.Single(orders.EnumerateArray());
        Assert.Equal(3, order.GetProperty("itemCount").GetInt32());
        Assert.Equal("T-Shirt", Assert.Single(order.GetProperty("productNames").EnumerateArray()).GetString());
    }

    [Fact]
    public async Task ThePriceComesFromTheServer()
    {
        var user = await server.SignUp();
        var variant = await CreateVariant(5);

        var response = await user.Client.PostAsJsonAsync(
            "orders",
            new { totalAmount = 0.01, status = 1, items = new[] { new { variantId = variant.Id, quantity = 2, unitPrice = 0.01 } } },
            Cancellation
        );
        var order = await response.Content.ReadFromJsonAsync<OrderBody>(Cancellation);

        Assert.Equal(Price * 2, order!.TotalAmount);
        Assert.Equal(OrderStatus.PendingPayment, order.Status);
    }

    [Fact]
    public async Task StockIsNeverOversold()
    {
        var user = await server.SignUp();
        var variant = await CreateVariant(3);

        var responses = await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => Order(user, variant)));

        Assert.Equal(3, responses.Count(response => response.StatusCode == HttpStatusCode.Created));
        Assert.Equal(7, responses.Count(response => response.StatusCode == HttpStatusCode.Conflict));
        Assert.Equal(0, await Stock(variant));
    }

    [Fact]
    public async Task CancellingTwiceRestocksOnce()
    {
        var user = await server.SignUp();
        var variant = await CreateVariant(5);
        var order = await PlaceOrder(user, variant, 2);

        var responses = await Task.WhenAll(
            Enumerable.Range(0, 5).Select(_ => user.Client.PostAsync($"orders/my/{order.Id}/cancel", null))
        );

        Assert.Single(responses, response => response.StatusCode == HttpStatusCode.OK);
        Assert.Equal(5, await Stock(variant));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(int.MaxValue)]
    public async Task QuantitiesAreLimited(int quantity)
    {
        var user = await server.SignUp();

        var response = await Order(user, await CreateVariant(5), quantity);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task OrdersCannotBeMarkedPaidWithoutAPayment()
    {
        var user = await server.SignUp();
        var order = await PlaceOrder(user, await CreateVariant(5));

        await user.Client.PostAsync($"orders/my/{order.Id}/pay", null, Cancellation);

        Assert.Equal(OrderStatus.PendingPayment, await Status(order.Id));
    }

    [Fact]
    public async Task UsersCannotReachEachOthersOrdersAndPayments()
    {
        var owner = await server.SignUp();
        var other = await server.SignUp();
        var order = await PlacePaidOrder(owner);
        var paymentId = await server.Database(db => db.Payments.Where(p => p.OrderId == order.Id).Select(p => p.Id).SingleAsync());

        var responses = new[]
        {
            await other.Client.GetAsync($"orders/my/{order.Id}", Cancellation),
            await other.Client.PostAsync($"orders/my/{order.Id}/cancel", null, Cancellation),
            await other.Client.GetAsync($"orders/{order.Id}", Cancellation),
            await other.Client.GetAsync($"payments/order/{order.Id}", Cancellation),
            await other.Client.PostAsync($"payments/{paymentId}/complete", null, Cancellation),
            await other.Client.PostAsync($"payments/{paymentId}/refund", null, Cancellation),
            await other.Client.PostAsJsonAsync("payments/checkout", new { orderId = order.Id }, Cancellation),
            await other.Client.PostAsJsonAsync("refunds", new { orderId = order.Id, requestedAmount = 5, reason = 11 }, Cancellation),
        };

        Assert.All(responses, response => Assert.Contains(response.StatusCode, new[] { HttpStatusCode.NotFound, HttpStatusCode.Forbidden }));
    }

    [Fact]
    public async Task APaymentMustMatchTheOrderTotal()
    {
        var user = await server.SignUp();
        var order = await PlaceOrder(user, await CreateVariant(5));
        await user.Client.PostAsJsonAsync("payments/checkout", new { orderId = order.Id }, Cancellation);
        var paymentId = await server.Database(db => db.Payments.Where(p => p.OrderId == order.Id).Select(p => p.Id).SingleAsync());
        await server.Database(db => db.Orders.Where(o => o.Id == order.Id).ExecuteUpdateAsync(set => set.SetProperty(o => o.TotalAmount, 500m)));

        var response = await user.Client.PostAsync($"payments/{paymentId}/complete", null, Cancellation);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(OrderStatus.PendingPayment, await Status(order.Id));
    }

    [Fact]
    public async Task WithdrawingARefundRestoresTheOrder()
    {
        var user = await server.SignUp();
        var order = await PlacePaidOrder(user, OrderStatus.Delivered);
        var refund = await RequestRefund(user, order);
        Assert.Equal(OrderStatus.RefundRequested, await Status(order.Id));

        var response = await user.Client.PutAsync($"refunds/{refund.Id}/cancel", null, Cancellation);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(OrderStatus.Delivered, await Status(order.Id));
    }

    [Fact]
    public async Task RejectingARefundRestoresTheOrder()
    {
        var user = await server.SignUp();
        var admin = await server.SignUpAdmin();
        var order = await PlacePaidOrder(user, OrderStatus.Shipped);
        var refund = await RequestRefund(user, order);

        var response = await admin.Client.PutAsJsonAsync($"refunds/{refund.Id}/reject", new { adminNotes = "No." }, Cancellation);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(OrderStatus.Shipped, await Status(order.Id));
        var sender = await server.Database(db =>
            db.ConversationMessages.Where(m => m.Conversation.OrderId == order.Id && m.Content.Contains("Rejected"))
                .Select(m => m.Participant.UserId)
                .SingleAsync()
        );
        Assert.Equal(admin.Id, sender);
    }

    [Fact]
    public async Task RefundedOrdersCannotBeCancelledAndRestocked()
    {
        var user = await server.SignUp();
        var admin = await server.SignUpAdmin();
        var order = await PlacePaidOrder(user);
        var refund = await RequestRefund(user, order);
        await admin.Client.PutAsJsonAsync($"refunds/{refund.Id}/approve", new { }, Cancellation);
        var processed = await admin.Client.PostAsync($"refunds/{refund.Id}/process", null, Cancellation);
        Assert.Equal(HttpStatusCode.OK, processed.StatusCode);

        var response = await admin.Client.PutAsJsonAsync($"orders/{order.Id}/status", new { status = (int)OrderStatus.Cancelled }, Cancellation);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(OrderStatus.Refunded, await Status(order.Id));
    }

    [Fact]
    public async Task OrdersStuckByAnOldWithdrawnRefundCanMoveOn()
    {
        var user = await server.SignUp();
        var admin = await server.SignUpAdmin();
        var order = await PlacePaidOrder(user, OrderStatus.RefundRequested);

        var response = await admin.Client.PutAsJsonAsync($"orders/{order.Id}/status", new { status = (int)OrderStatus.Paid }, Cancellation);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task PaidOrdersCannotBeDeleted()
    {
        var user = await server.SignUp();
        var admin = await server.SignUpAdmin();
        var order = await PlacePaidOrder(user);

        var response = await admin.Client.DeleteAsync($"orders/{order.Id}", Cancellation);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task RefundRequestsRejectInvalidInput()
    {
        var user = await server.SignUp();
        var order = await PlacePaidOrder(user);

        var reason = await user.Client.PostAsJsonAsync("refunds", new { orderId = order.Id, requestedAmount = 5, reason = 99 }, Cancellation);
        var notes = await user.Client.PostAsJsonAsync(
            "refunds",
            new { orderId = order.Id, requestedAmount = 5, reason = 11, customerNotes = new string('a', 1001) },
            Cancellation
        );
        var amount = await user.Client.PostAsJsonAsync("refunds", new { orderId = order.Id, requestedAmount = 5000, reason = 11 }, Cancellation);

        Assert.All([reason, notes, amount], response => Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode));
    }

    [Theory]
    [InlineData(OrderStatus.PendingPayment, false)]
    [InlineData(OrderStatus.Paid, true)]
    [InlineData(OrderStatus.Processing, true)]
    [InlineData(OrderStatus.Shipped, true)]
    [InlineData(OrderStatus.Delivered, true)]
    [InlineData(OrderStatus.Cancelled, false)]
    [InlineData(OrderStatus.RefundRequested, true)]
    [InlineData(OrderStatus.RefundApproved, true)]
    [InlineData(OrderStatus.Refunded, false)]
    public async Task OnlyMoneyThatWasKeptCountsAsSpent(OrderStatus status, bool counts)
    {
        var user = await server.SignUp();
        await server.Save(new Order { UserId = user.Id, Status = status, TotalAmount = 30m });

        var stats = await user.Client.GetFromJsonAsync<JsonElement>("orders/my/stats", Cancellation);

        Assert.Equal(counts ? 30m : 0m, stats.GetProperty("totalSpent").GetDecimal());
    }

    [Fact]
    public async Task StaffSeeEveryOrderStatus()
    {
        var user = await server.SignUp();
        var admin = await server.SignUpAdmin();
        foreach (var status in Enum.GetValues<OrderStatus>())
            await server.Save(new Order { UserId = user.Id, Status = status, TotalAmount = 30m });

        var stats = await admin.Client.GetFromJsonAsync<JsonElement>("orders/stats", Cancellation);

        var counts = stats.GetProperty("statusDistribution").EnumerateArray().Select(s => s.GetProperty("count").GetInt32()).ToList();
        Assert.Equal(Enum.GetValues<OrderStatus>().Length, counts.Count);
        Assert.All(counts, count => Assert.True(count > 0));
        Assert.Equal(6, stats.GetProperty("monthlyRevenue").GetArrayLength());
    }

    [Fact]
    public async Task OrdersKeepThePrintPriceTheyWereSoldAt()
    {
        var user = await server.SignUp();
        var variant = await CreateVariant(5);
        var imprint = await server.Save(
            new Imprint { Name = "Print", ProductId = variant.ProductId, UserId = user.Id, Data = "{}", CustomizationPrice = 5m }
        );
        var created = await user.Client.PostAsJsonAsync(
            "orders",
            new { items = new[] { new { variantId = variant.Id, imprintId = imprint.Id, quantity = 2 } } },
            Cancellation
        );
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var order = (await created.Content.ReadFromJsonAsync<OrderBody>(Cancellation))!;
        await server.Database(db =>
            db.Imprints.Where(i => i.Id == imprint.Id).ExecuteUpdateAsync(set => set.SetProperty(i => i.CustomizationPrice, 9m), Cancellation)
        );

        var body = await user.Client.GetFromJsonAsync<JsonElement>($"orders/my/{order.Id}", Cancellation);

        Assert.Equal(5m, body.GetProperty("items")[0].GetProperty("customizationPrice").GetDecimal());
        Assert.Equal((Price + 5m) * 2, body.GetProperty("totalAmount").GetDecimal());
    }

    [Fact]
    public async Task APaymentIsRefundedOnce()
    {
        var user = await server.SignUp();
        var admin = await server.SignUpAdmin();
        var order = await PlacePaidOrder(user);
        var paymentId = await server.Database(db => db.Payments.Where(p => p.OrderId == order.Id).Select(p => p.Id).SingleAsync());

        var responses = await Task.WhenAll(
            Enumerable.Range(0, 5).Select(_ => admin.Client.PostAsync($"payments/{paymentId}/refund", null, Cancellation))
        );

        Assert.Single(responses, response => response.StatusCode == HttpStatusCode.OK);
        Assert.Equal(OrderStatus.Refunded, await Status(order.Id));
    }
}
