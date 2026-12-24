using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PrintlyServer.Controllers.Dtos;
using PrintlyServer.Data;
using PrintlyServer.Data.Auth;
using PrintlyServer.Data.Entities;

namespace PrintlyServer.Controllers;

[Route("orders")]
[Authorize]
public class OrderController(DatabaseContext context) : BaseController(context)
{
    /// <summary>
    /// Get order statistics for the current user
    /// </summary>
    [HttpGet("my/stats")]
    public async Task<ActionResult<UserOrderStatsResponse>> GetMyOrderStats()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var orders = await Context
            .Orders.Where(o => o.UserId == userId)
            .Select(o => new { o.Status, o.TotalAmount })
            .ToListAsync();

        var activeStatuses = new[]
        {
            OrderStatus.PendingPayment,
            OrderStatus.Paid,
            OrderStatus.Processing,
            OrderStatus.Shipped,
        };
        var activeOrders = orders.Count(o => activeStatuses.Contains(o.Status));
        var pendingPayment = orders.Count(o => o.Status == OrderStatus.PendingPayment);
        var completedOrders = orders.Count(o => o.Status == OrderStatus.Delivered);
        var totalSpent = orders.Where(o => o.Status.IsSold()).Sum(o => o.TotalAmount);

        return Ok(new UserOrderStatsResponse(activeOrders, pendingPayment, completedOrders, totalSpent));
    }

    /// <summary>
    /// Get all orders for the current user
    /// </summary>
    [HttpGet("my")]
    public async Task<ActionResult<IEnumerable<OrderSummaryResponse>>> GetMyOrders(
        [FromQuery] OrderStatus? status = null
    )
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var query = Context.Orders.Where(o => o.UserId == userId);

        if (status.HasValue)
            query = query.Where(o => o.Status == status.Value);

        var orders = await query
            .Include(o => o.User)
            .Include(o => o.Items)
            .OrderByDescending(o => o.CreatedAt)
            .Select(o => new OrderSummaryResponse(
                o.Id,
                o.UserId,
                o.User.Email ?? "",
                o.Status,
                o.TotalAmount,
                o.Items.Sum(i => i.Quantity),
                o.Items.OrderBy(i => i.CreatedAt).ThenBy(i => i.Id).Select(i => i.Variant.Product.Name).ToList(),
                o.Items.OrderBy(i => i.CreatedAt)
                    .ThenBy(i => i.Id)
                    .Where(i => i.Variant.Product.ImageId != null)
                    .Select(i => $"/assets/{i.Variant.Product.ImageId}/view")
                    .FirstOrDefault(),
                o.CreatedAt,
                o.UpdatedAt
            ))
            .ToListAsync();

        return Ok(orders);
    }

    /// <summary>
    /// Get a specific order for the current user
    /// </summary>
    [HttpGet("my/{id:guid}")]
    public async Task<ActionResult<OrderResponse>> GetMyOrder(Guid id)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var order = await Context
            .Orders.Include(o => o.User)
            .Include(o => o.Items)
                .ThenInclude(i => i.Variant)
                    .ThenInclude(v => v.Product)
            .Include(o => o.Items)
                .ThenInclude(i => i.Imprint)
            .FirstOrDefaultAsync(o => o.Id == id && o.UserId == userId);

        if (order == null)
            return NotFound(new { message = "Order not found" });

        return Ok(MapToOrderResponse(order));
    }

    /// <summary>
    /// Create a new order for the current user.
    /// This validates stock availability and deducts inventory atomically.
    /// </summary>
    [HttpPost]
    public async Task<ActionResult<OrderResponse>> CreateOrder([FromBody] CreateOrderDto dto)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        if (dto.Items == null || dto.Items.Count == 0)
            return BadRequest(new { message = "Order must have at least one item" });

        // Use a transaction to ensure atomicity
        await using var transaction = await Context.Database.BeginTransactionAsync();

        try
        {
            var orderItems = new List<OrderItem>();
            decimal totalAmount = 0;

            // The same order for everyone, so two orders for the same variants cannot block each other
            foreach (var item in dto.Items.OrderBy(i => i.VariantId))
            {
                // Validate variant exists and get product info
                var variant = await Context
                    .ProductVariants.Include(v => v.Product)
                    .Include(v => v.Inventory)
                    .FirstOrDefaultAsync(v => v.Id == item.VariantId);

                if (variant == null)
                {
                    await transaction.RollbackAsync();
                    return BadRequest(new { message = $"Variant with ID {item.VariantId} not found" });
                }

                if (!variant.Product.IsActive)
                {
                    await transaction.RollbackAsync();
                    return BadRequest(new { message = $"Product '{variant.Product.Name}' is not available" });
                }

                if (item.Quantity <= 0)
                {
                    await transaction.RollbackAsync();
                    return BadRequest(new { message = "Quantity must be at least 1" });
                }

                // Check inventory
                if (variant.Inventory == null)
                {
                    await transaction.RollbackAsync();
                    return Conflict(new { message = $"No inventory record for variant {item.VariantId}" });
                }

                // Checks and deducts in one statement, so two buyers cannot take the same stock
                var deducted = await Context
                    .Inventories.Where(i => i.VariantId == item.VariantId && i.Quantity >= item.Quantity)
                    .ExecuteUpdateAsync(set =>
                        set.SetProperty(i => i.Quantity, i => i.Quantity - item.Quantity)
                            .SetProperty(i => i.UpdatedAt, DateTime.UtcNow)
                    );

                if (deducted == 0)
                {
                    await transaction.RollbackAsync();
                    return Conflict(
                        new
                        {
                            message = $"Insufficient stock for '{variant.Product.Name}' ({variant.Size}/{variant.Color}). "
                                + $"Available: {variant.Inventory.Quantity}, Requested: {item.Quantity}",
                        }
                    );
                }

                // Calculate base price
                decimal unitPrice = variant.Product.BasePrice;
                decimal customizationPrice = 0m;

                // Handle imprint customization
                if (item.ImprintId.HasValue)
                {
                    var imprint = await Context.Imprints.FirstOrDefaultAsync(i =>
                        i.Id == item.ImprintId.Value && i.UserId == userId
                    );

                    if (imprint == null)
                    {
                        await transaction.RollbackAsync();
                        return BadRequest(new { message = $"Imprint {item.ImprintId} not found or not owned by user" });
                    }

                    // Validate imprint is for this product (if it has a product restriction)
                    if (imprint.ProductId.HasValue && imprint.ProductId != variant.ProductId)
                    {
                        await transaction.RollbackAsync();
                        return BadRequest(new { message = "Imprint is not compatible with selected product" });
                    }

                    customizationPrice = imprint.CustomizationPrice;
                }

                // Calculate total price including customization
                decimal itemTotalPrice = unitPrice + customizationPrice;
                decimal subtotal = itemTotalPrice * item.Quantity;

                // Create order item
                var orderItem = new OrderItem
                {
                    VariantId = item.VariantId,
                    RequestId = item.RequestId,
                    ImprintId = item.ImprintId,
                    Quantity = item.Quantity,
                    UnitPrice = unitPrice,
                    Subtotal = subtotal,
                };

                orderItems.Add(orderItem);
                totalAmount += subtotal;
            }

            // Create order
            var order = new Order
            {
                UserId = userId,
                Status = OrderStatus.PendingPayment,
                TotalAmount = totalAmount,
                Items = orderItems,
            };

            Context.Orders.Add(order);
            await Context.SaveChangesAsync();
            await transaction.CommitAsync();

            // Reload with full navigation properties
            var createdOrder = await Context
                .Orders.Include(o => o.User)
                .Include(o => o.Items)
                    .ThenInclude(i => i.Variant)
                        .ThenInclude(v => v.Product)
                .Include(o => o.Items)
                    .ThenInclude(i => i.Imprint)
                .FirstAsync(o => o.Id == order.Id);

            return CreatedAtAction(nameof(GetMyOrder), new { id = order.Id }, MapToOrderResponse(createdOrder));
        }
        catch (Exception)
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    /// <summary>
    /// Cancel an order (user can only cancel their own PendingPayment orders)
    /// </summary>
    [HttpPost("my/{id:guid}/cancel")]
    public async Task<ActionResult<OrderResponse>> CancelMyOrder(Guid id)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        await using var transaction = await Context.Database.BeginTransactionAsync();

        try
        {
            await LockOrderAsync(id);

            var order = await Context
                .Orders.Include(o => o.User)
                .Include(o => o.Items)
                .FirstOrDefaultAsync(o => o.Id == id && o.UserId == userId);

            if (order == null)
            {
                await transaction.RollbackAsync();
                return NotFound(new { message = "Order not found" });
            }

            if (order.Status != OrderStatus.PendingPayment)
            {
                await transaction.RollbackAsync();
                return BadRequest(new { message = "Only pending payment orders can be cancelled by the user" });
            }

            await RestockAsync(order);

            order.Status = OrderStatus.Cancelled;
            await Context.SaveChangesAsync();
            await transaction.CommitAsync();

            // Reload with product info
            var updatedOrder = await Context
                .Orders.Include(o => o.User)
                .Include(o => o.Items)
                    .ThenInclude(i => i.Variant)
                        .ThenInclude(v => v.Product)
                .Include(o => o.Items)
                    .ThenInclude(i => i.Imprint)
                .FirstAsync(o => o.Id == id);

            return Ok(MapToOrderResponse(updatedOrder));
        }
        catch (Exception)
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    // ==================== Admin Endpoints ====================

    /// <summary>
    /// Get admin order statistics for dashboard
    /// </summary>
    [HttpGet("stats")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<AdminOrderStatsResponse>> GetAdminOrderStats()
    {
        var orders = await Context
            .Orders.Select(o => new
            {
                o.Status,
                o.TotalAmount,
                o.CreatedAt,
            })
            .ToListAsync();

        // Calculate stats
        var totalOrders = orders.Count;
        var totalRevenue = orders.Where(o => o.Status.IsSold()).Sum(o => o.TotalAmount);
        var pendingOrders = orders.Count(o => o.Status == OrderStatus.PendingPayment);
        var processingOrders = orders.Count(o => o.Status == OrderStatus.Paid || o.Status == OrderStatus.Processing);
        var shippedOrders = orders.Count(o => o.Status == OrderStatus.Shipped);
        var completedOrders = orders.Count(o => o.Status == OrderStatus.Delivered);
        var cancelledOrders = orders.Count(o => o.Status == OrderStatus.Cancelled);

        // Calculate monthly revenue for the last 6 months
        var now = DateTime.UtcNow;
        var sixMonthsAgo = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(-5);
        var monthlyRevenue = orders
            .Where(o => o.Status.IsSold() && o.CreatedAt >= sixMonthsAgo)
            .GroupBy(o => new { o.CreatedAt.Year, o.CreatedAt.Month })
            .Select(g => new MonthlyRevenueData($"{g.Key.Year}-{g.Key.Month:D2}", g.Sum(o => o.TotalAmount), g.Count()))
            .OrderBy(m => m.Month)
            .ToList();

        // Fill in missing months with zero values
        var allMonths = new List<MonthlyRevenueData>();
        for (var i = 0; i < 6; i++)
        {
            var date = sixMonthsAgo.AddMonths(i);
            var monthKey = $"{date.Year}-{date.Month:D2}";
            var existing = monthlyRevenue.FirstOrDefault(m => m.Month == monthKey);
            allMonths.Add(existing ?? new MonthlyRevenueData(monthKey, 0, 0));
        }

        // Order status distribution
        var statusDistribution = new List<OrderStatusData>
        {
            new("Pending Payment", pendingOrders),
            new("Paid", orders.Count(o => o.Status == OrderStatus.Paid)),
            new("Processing", orders.Count(o => o.Status == OrderStatus.Processing)),
            new("Shipped", shippedOrders),
            new("Delivered", completedOrders),
            new("Cancelled", cancelledOrders),
            new("Refund Requested", orders.Count(o => o.Status == OrderStatus.RefundRequested)),
            new("Refund Approved", orders.Count(o => o.Status == OrderStatus.RefundApproved)),
            new("Refunded", orders.Count(o => o.Status == OrderStatus.Refunded)),
        };

        return Ok(
            new AdminOrderStatsResponse(
                totalOrders,
                totalRevenue,
                pendingOrders,
                processingOrders,
                shippedOrders,
                completedOrders,
                cancelledOrders,
                allMonths,
                statusDistribution
            )
        );
    }

    /// <summary>
    /// Get all orders (admin only)
    /// </summary>
    [HttpGet]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<IEnumerable<OrderSummaryResponse>>> GetAllOrders(
        [FromQuery] OrderStatus? status = null,
        [FromQuery] string? userId = null
    )
    {
        var query = Context.Orders.AsQueryable();

        if (status.HasValue)
            query = query.Where(o => o.Status == status.Value);

        if (!string.IsNullOrEmpty(userId))
            query = query.Where(o => o.UserId == userId);

        var orders = await query
            .Include(o => o.User)
            .Include(o => o.Items)
            .OrderByDescending(o => o.CreatedAt)
            .Select(o => new OrderSummaryResponse(
                o.Id,
                o.UserId,
                o.User.Email ?? "",
                o.Status,
                o.TotalAmount,
                o.Items.Sum(i => i.Quantity),
                o.Items.OrderBy(i => i.CreatedAt).ThenBy(i => i.Id).Select(i => i.Variant.Product.Name).ToList(),
                o.Items.OrderBy(i => i.CreatedAt)
                    .ThenBy(i => i.Id)
                    .Where(i => i.Variant.Product.ImageId != null)
                    .Select(i => $"/assets/{i.Variant.Product.ImageId}/view")
                    .FirstOrDefault(),
                o.CreatedAt,
                o.UpdatedAt
            ))
            .ToListAsync();

        return Ok(orders);
    }

    /// <summary>
    /// Get a specific order by ID (admin only)
    /// </summary>
    [HttpGet("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<OrderResponse>> GetOrder(Guid id)
    {
        var order = await Context
            .Orders.Include(o => o.User)
            .Include(o => o.Items)
                .ThenInclude(i => i.Variant)
                    .ThenInclude(v => v.Product)
            .Include(o => o.Items)
                .ThenInclude(i => i.Imprint)
            .FirstOrDefaultAsync(o => o.Id == id);

        if (order == null)
            return NotFound(new { message = "Order not found" });

        return Ok(MapToOrderResponse(order));
    }

    /// <summary>
    /// Update order status (admin only)
    /// Valid transitions: PendingPayment → Paid → Processing → Shipped → Delivered
    /// Cancelled is terminal.
    /// </summary>
    [HttpPut("{id:guid}/status")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<OrderResponse>> UpdateOrderStatus(Guid id, [FromBody] UpdateOrderStatusDto dto)
    {
        await using var transaction = await Context.Database.BeginTransactionAsync();

        try
        {
            await LockOrderAsync(id);

            var order = await Context
                .Orders.Include(o => o.User)
                .Include(o => o.Items)
                .FirstOrDefaultAsync(o => o.Id == id);

            if (order == null)
            {
                await transaction.RollbackAsync();
                return NotFound(new { message = "Order not found" });
            }

            // Validate status transition
            var validationResult = await ValidateStatusTransitionAsync(order, dto.Status);
            if (validationResult != null)
            {
                await transaction.RollbackAsync();
                return BadRequest(new { message = validationResult });
            }

            // If cancelling, restore inventory
            if (dto.Status == OrderStatus.Cancelled && order.Status != OrderStatus.Cancelled)
            {
                await RestockAsync(order);
            }

            order.Status = dto.Status;
            await Context.SaveChangesAsync();
            await transaction.CommitAsync();

            // Reload with product info
            var updatedOrder = await Context
                .Orders.Include(o => o.User)
                .Include(o => o.Items)
                    .ThenInclude(i => i.Variant)
                        .ThenInclude(v => v.Product)
                .Include(o => o.Items)
                    .ThenInclude(i => i.Imprint)
                .FirstAsync(o => o.Id == id);

            return Ok(MapToOrderResponse(updatedOrder));
        }
        catch (Exception)
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    /// <summary>
    /// Update order details (admin only)
    /// </summary>
    [HttpPut("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<OrderResponse>> UpdateOrder(Guid id, [FromBody] AdminUpdateOrderDto dto)
    {
        await using var transaction = await Context.Database.BeginTransactionAsync();

        try
        {
            await LockOrderAsync(id);

            var order = await Context
                .Orders.Include(o => o.User)
                .Include(o => o.Items)
                .FirstOrDefaultAsync(o => o.Id == id);

            if (order == null)
            {
                await transaction.RollbackAsync();
                return NotFound(new { message = "Order not found" });
            }

            if (order.Status == OrderStatus.Cancelled)
            {
                await transaction.RollbackAsync();
                return BadRequest(new { message = "Cannot update a cancelled order" });
            }

            if (dto.Status.HasValue)
            {
                var validationResult = await ValidateStatusTransitionAsync(order, dto.Status.Value);
                if (validationResult != null)
                {
                    await transaction.RollbackAsync();
                    return BadRequest(new { message = validationResult });
                }

                // If cancelling, restore inventory
                if (dto.Status.Value == OrderStatus.Cancelled)
                {
                    await RestockAsync(order);
                }

                order.Status = dto.Status.Value;
            }

            if (dto.TotalAmount.HasValue)
                order.TotalAmount = dto.TotalAmount.Value;

            await Context.SaveChangesAsync();
            await transaction.CommitAsync();

            // Reload with product info
            var updatedOrder = await Context
                .Orders.Include(o => o.User)
                .Include(o => o.Items)
                    .ThenInclude(i => i.Variant)
                        .ThenInclude(v => v.Product)
                .Include(o => o.Items)
                    .ThenInclude(i => i.Imprint)
                .FirstAsync(o => o.Id == id);

            return Ok(MapToOrderResponse(updatedOrder));
        }
        catch (Exception)
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    /// <summary>
    /// Delete an unpaid order (admin only)
    /// </summary>
    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult> DeleteOrder(Guid id)
    {
        await using var transaction = await Context.Database.BeginTransactionAsync();

        try
        {
            await LockOrderAsync(id);

            var order = await Context
                .Orders.Include(o => o.Items)
                .FirstOrDefaultAsync(o => o.Id == id);

            if (order == null)
            {
                await transaction.RollbackAsync();
                return NotFound(new { message = "Order not found" });
            }

            // Payments and refunds are records that outlive the order's usefulness
            if (await Context.Payments.AnyAsync(p => p.OrderId == id))
            {
                await transaction.RollbackAsync();
                return Conflict(new { message = "Orders with a payment cannot be deleted. Cancel the order instead." });
            }

            // Restore inventory if not already cancelled
            if (order.Status != OrderStatus.Cancelled)
            {
                await RestockAsync(order);
            }

            // Hard delete the order and its items
            Context.Orders.Remove(order);
            await Context.SaveChangesAsync();
            await transaction.CommitAsync();

            return NoContent();
        }
        catch (Exception)
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    // ==================== Helper Methods ====================

    private async Task RestockAsync(Order order)
    {
        foreach (var item in order.Items.OrderBy(i => i.VariantId))
        {
            await Context
                .Inventories.Where(i => i.VariantId == item.VariantId)
                .ExecuteUpdateAsync(set =>
                    set.SetProperty(i => i.Quantity, i => i.Quantity + item.Quantity)
                        .SetProperty(i => i.UpdatedAt, DateTime.UtcNow)
                );
        }
    }

    private async Task<string?> ValidateStatusTransitionAsync(Order order, OrderStatus newStatus)
    {
        var currentStatus = order.Status;

        // Refunds move the order themselves. Orders whose request was withdrawn before that restored the status are
        // still marked as requested, so staff can put those back.
        if (currentStatus is OrderStatus.RefundRequested or OrderStatus.RefundApproved or OrderStatus.Refunded)
        {
            var hasRefund = await Context.Refunds.AnyAsync(r => r.OrderId == order.Id);
            if (hasRefund || currentStatus != OrderStatus.RefundRequested)
                return "The refund decides the status of this order";

            if (newStatus is OrderStatus.Paid or OrderStatus.Delivered)
                return null;
            currentStatus = OrderStatus.Paid;
        }

        // Cancelled is terminal - cannot transition from cancelled
        if (currentStatus == OrderStatus.Cancelled)
            return "Cannot change status of a cancelled order";

        // Delivered is terminal - cannot transition from delivered
        if (currentStatus == OrderStatus.Delivered)
            return "Cannot change status of a delivered order";

        // Define valid forward transitions
        var validTransitions = new Dictionary<OrderStatus, OrderStatus[]>
        {
            { OrderStatus.PendingPayment, [OrderStatus.Paid, OrderStatus.Cancelled] },
            { OrderStatus.Paid, [OrderStatus.Processing, OrderStatus.Shipped, OrderStatus.Cancelled] },
            { OrderStatus.Processing, [OrderStatus.Shipped, OrderStatus.Cancelled] },
            { OrderStatus.Shipped, [OrderStatus.Delivered, OrderStatus.Cancelled] },
        };

        if (validTransitions.TryGetValue(currentStatus, out var allowed) && allowed.Contains(newStatus))
            return null;

        return $"Invalid status transition from {currentStatus} to {newStatus}";
    }

    private static OrderResponse MapToOrderResponse(Order order)
    {
        return new OrderResponse(
            order.Id,
            order.UserId,
            order.User.Email ?? "",
            order.Status,
            order.TotalAmount,
            order.CreatedAt,
            order.UpdatedAt,
            order
                .Items.Select(i => new OrderItemResponse(
                    i.Id,
                    i.OrderId,
                    i.VariantId,
                    i.RequestId,
                    i.ImprintId,
                    i.Imprint?.Name,
                    i.Variant.Product.Name,
                    i.Variant.Product.ImageId != null ? $"/assets/{i.Variant.Product.ImageId}/view" : null,
                    i.Variant.Size,
                    i.Variant.Color,
                    i.Quantity,
                    i.UnitPrice,
                    i.CustomizationPrice,
                    i.Subtotal,
                    i.CreatedAt,
                    i.UpdatedAt
                ))
                .ToList()
        );
    }
}
