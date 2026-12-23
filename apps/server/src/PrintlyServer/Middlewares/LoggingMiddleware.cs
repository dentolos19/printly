using System.Diagnostics;

namespace PrintlyServer.Middlewares;

public class LoggingMiddleware(RequestDelegate next, ILogger<LoggingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        // Read before the pipeline changes it. The query string stays out, because it can hold an access token.
        var path = context.Request.Path;
        var stopwatch = Stopwatch.StartNew();
        await next(context);

        logger.LogInformation(
            "{Method} {Path} {Status} in {Duration}ms",
            context.Request.Method,
            path,
            context.Response.StatusCode,
            stopwatch.ElapsedMilliseconds
        );
    }
}
