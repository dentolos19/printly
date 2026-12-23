using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PrintlyServer.Data;

namespace PrintlyServer.Controllers;

/// <summary>
/// A custom implementation of <see cref="ControllerBase"/> that
/// <list type="bullet">
/// <item><description>
/// Automatically injects the project's global database context (<see cref="DatabaseContext"/>)
/// </description></item>
/// <item><description>
/// Implements <see cref="ApiControllerAttribute"/> such that all controllers inheriting from it will receive it as well
/// </description></item>
/// <item><description>
/// Sets the default route to /controller/actionname
/// </description></item>
/// </list>
/// </summary>
/// <example>
/// <code>
/// //How to inherit from BaseController:
/// public class MyController(DatabaseContext context) : BaseController(context)
/// {
///     //at this point, the db is already included
/// }
/// </code>
/// </example>
/// <param name="context">A readonly reference to the database (this part is handled by ASP already via the builder instructions in the main Program.cs file), used inside each controller via the inherited property <see cref="Context"/></param>
[ApiController]
[Route("[controller]")]
public class BaseController(DatabaseContext context) : ControllerBase
{
    protected DatabaseContext Context { get; } = context;

    /// <summary>
    /// Whether the user uploaded or generated the asset, so they may attach it to something of theirs.
    /// </summary>
    protected Task<bool> OwnsAssetAsync(string userId, Guid assetId) =>
        Context.Assets.AnyAsync(a => a.Id == assetId && a.UserId == userId && !a.IsDeleted);

    /// <summary>
    /// Holds the order's row until the transaction ends, so two requests cannot both act on the same status.
    /// </summary>
    protected Task LockOrderAsync(Guid orderId) =>
        Context.Database.ExecuteSqlAsync($"""SELECT 1 FROM "Orders" WHERE "Id" = {orderId} FOR UPDATE""");

    /// <summary>
    /// Whether a file is an image that browsers can show, judged by its content. The content type it was sent with is
    /// whatever the sender says it is.
    /// </summary>
    protected static bool IsImage(IFormFile file)
    {
        using var stream = file.OpenReadStream();
        return Utilities.GetContentType(stream) is "image/jpeg" or "image/png" or "image/gif" or "image/webp";
    }

    /// <summary>
    /// Whether a value fits a `jsonb` column.
    /// </summary>
    protected static bool IsJson(string value)
    {
        try
        {
            using var _ = JsonDocument.Parse(value);
            return true;
        }
        catch (JsonException)
        {
            return false;
        }
    }
}
