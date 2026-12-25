namespace PrintlyServer.Middlewares;

/// <summary>
/// Rejects changes and live connections that another site's page asked for. The browser sends the session's cookies by
/// itself, and <c>SameSite</c> still counts every subdomain of the domain as the same site.
/// </summary>
public class SameOriginMiddleware(RequestDelegate next, IConfiguration configuration)
{
    private readonly string _appUrl = (configuration["APP_URL"] ?? "http://localhost:3000").TrimEnd('/');

    public Task InvokeAsync(HttpContext context)
    {
        var request = context.Request;
        var isRead =
            HttpMethods.IsGet(request.Method)
            || HttpMethods.IsHead(request.Method)
            || HttpMethods.IsOptions(request.Method);
        // Browsers always name the origin of these requests, and clients other than browsers send no cookies by themselves
        var origin = request.Headers.Origin.ToString();
        if (
            (isRead && !request.Path.StartsWithSegments("/hubs"))
            || origin.Length == 0
            || origin == _appUrl
            || origin == $"{request.Scheme}://{request.Host}"
        )
            return next(context);

        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return context.Response.WriteAsJsonAsync(new { message = "This request did not come from the app." });
    }
}
