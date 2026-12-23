using System.Globalization;
using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using PrintlyServer.Controllers;
using PrintlyServer.Data;
using PrintlyServer.Data.Auth;
using PrintlyServer.Data.Entities;
using PrintlyServer.Providers;
using PrintlyServer.Services;

namespace PrintlyServer.Extensions;

public static class ServiceExtensions
{
    /// <summary>
    /// Trust the forwarded headers from the edge proxy. The server is only reachable on the private network.
    /// </summary>
    public static IServiceCollection SetupProxy(this IServiceCollection services)
    {
        services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders =
                ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedHost | ForwardedHeaders.XForwardedProto;
            options.KnownIPNetworks.Clear();
            options.KnownProxies.Clear();
        });

        return services;
    }

    /// <summary>
    /// Setup Cross-Origin Resource Sharing (CORS) to allow our app to access this server.
    /// </summary>
    public static IServiceCollection SetupCors(this IServiceCollection services)
    {
        var appUrl = Environment.GetEnvironmentVariable("APP_URL") ?? "http://localhost:3000";

        services.AddCors(options =>
        {
            options.AddPolicy(
                AppExtensions.CorsPolicy,
                policy =>
                {
                    policy
                        .WithOrigins(appUrl)
                        .AllowAnyMethod()
                        .AllowAnyHeader()
                        .AllowCredentials();
                }
            );
        });

        return services;
    }

    /// <summary>
    /// Setup SignalR for real-time communication with proper timeout configuration.
    /// </summary>
    public static IServiceCollection SetupCommunications(
        this IServiceCollection services,
        IHostEnvironment environment
    )
    {
        services.AddSignalR(options =>
        {
            // Hub exceptions can hold internals, so only development sends them to the client
            options.EnableDetailedErrors = environment.IsDevelopment();

            // Increase timeouts to prevent premature disconnections
            options.ClientTimeoutInterval = TimeSpan.FromSeconds(60);
            options.HandshakeTimeout = TimeSpan.FromSeconds(30);
            options.KeepAliveInterval = TimeSpan.FromSeconds(15);

            // Max message size (default is 32KB)
            options.MaximumReceiveMessageSize = 64 * 1024; // 64KB
        });

        // Register custom user ID provider to support both "sub" and NameIdentifier claims
        services.AddSingleton<IUserIdProvider, CustomUserIdProvider>();

        return services;
    }

    /// <summary>
    /// Setup authentication and authorization using JWT and Identity
    /// </summary>
    public static IServiceCollection SetupAuth(this IServiceCollection services, IHostEnvironment environment)
    {
        // Load environment variables
        var secretKey = Environment.GetEnvironmentVariable("SECRET_KEY");
        var googleClientId = Environment.GetEnvironmentVariable("GOOGLE_CLIENT_ID");
        var googleClientSecret = Environment.GetEnvironmentVariable("GOOGLE_CLIENT_SECRET");

        // Without a key, anyone could sign a token for any user
        if (string.IsNullOrWhiteSpace(secretKey) && !environment.IsDevelopment())
            throw new InvalidOperationException("SECRET_KEY is required.");

        var authentication = services
            .AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultSignInScheme = IdentityConstants.ExternalScheme;
            })
            .AddCookie()
            .AddJwtBearer(options =>
            {
                // CRITICAL: Disable claim type mapping so "sub" stays as "sub"
                // Without this, "sub" gets mapped to a long URI claim type
                options.MapInboundClaims = false;

                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = false,
                    ValidateAudience = false,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = IdentityService.CreateSigningKey(secretKey),
                    ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                    NameClaimType = "sub", // Tell ASP.NET Core to use "sub" for user identity
                };

                // Handle JWT token from query string for SignalR WebSocket connections
                options.Events = new JwtBearerEvents
                {
                    OnMessageReceived = context =>
                    {
                        var accessToken = context.Request.Query["access_token"];
                        var path = context.HttpContext.Request.Path;
                        if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs/conversation"))
                        {
                            context.Token = accessToken;
                        }
                        return Task.CompletedTask;
                    },
                    OnTokenValidated = ApplyCurrentUserAsync,
                };
            });

        // Google rejects every request when its credentials are missing, so local development runs without it
        if (!string.IsNullOrEmpty(googleClientId) && !string.IsNullOrEmpty(googleClientSecret))
        {
            authentication.AddGoogle(options =>
            {
                options.ClientId = googleClientId;
                options.ClientSecret = googleClientSecret;
                options.SignInScheme = IdentityConstants.ExternalScheme;
                options.CallbackPath = "/auth/google/callback";
                options.CorrelationCookie.SameSite = SameSiteMode.Lax;
                options.ClaimActions.MapJsonKey(AuthController.GoogleEmailVerifiedClaim, "email_verified");
            });
        }

        services
            .AddAuthorizationBuilder()
            .AddPolicy(Policies.AdminOnly, policy => policy.RequireRole(Roles.Admin))
            .AddPolicy(Policies.LoggedIn, policy => policy.RequireRole(Roles.Admin, Roles.User));

        services
            .AddIdentityApiEndpoints<User>()
            .AddRoles<IdentityRole>()
            .AddEntityFrameworkStores<DatabaseContext>()
            .AddDefaultTokenProviders();

        return services;
    }

    /// <summary>
    /// A token lives for days, so bans, role changes, and new passwords have to apply from the database.
    /// </summary>
    private static async Task ApplyCurrentUserAsync(TokenValidatedContext context)
    {
        var userId = context.Principal?.GetUserId();
        var database = context.HttpContext.RequestServices.GetRequiredService<DatabaseContext>();
        var user = await database
            .Users.Where(u => u.Id == userId)
            .Select(u => new { u.IsBanned, u.Role, u.SecurityStamp })
            .FirstOrDefaultAsync(context.HttpContext.RequestAborted);
        var stamp = context.Principal?.FindFirst(IdentityService.StampClaim)?.Value;

        // Tokens issued before the stamp claim existed stay valid until they expire
        if (user == null || user.IsBanned || (stamp != null && stamp != IdentityService.HashStamp(user.SecurityStamp)))
        {
            context.Fail("The session is no longer valid.");
            return;
        }

        var identity = (ClaimsIdentity)context.Principal!.Identity!;
        foreach (var claim in identity.FindAll(identity.RoleClaimType).ToList())
            identity.RemoveClaim(claim);
        identity.AddClaim(new Claim(identity.RoleClaimType, user.Role));
    }

    /// <summary>
    /// Setup limits for sign-in and for the endpoints that cost money
    /// </summary>
    public static IServiceCollection SetupRateLimits(this IServiceCollection services)
    {
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = async (context, cancellationToken) =>
            {
                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                    context.HttpContext.Response.Headers.RetryAfter = Math.Ceiling(retryAfter.TotalSeconds)
                        .ToString(CultureInfo.InvariantCulture);
                const string message = "You are doing that too often. Please try again later.";
                await context.HttpContext.Response.WriteAsJsonAsync(
                    new { message, error = message },
                    cancellationToken
                );
            };

            foreach (var (policy, limit) in RateLimits.PerMinute)
                options.AddPolicy(policy, context => Partition(context, policy, limit, TimeSpan.FromMinutes(1)));

            options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
            {
                var policy = context.GetEndpoint()?.Metadata.GetMetadata<EnableRateLimitingAttribute>()?.PolicyName;
                return policy != null && RateLimits.PerDay.TryGetValue(policy, out var limit)
                    ? Partition(context, policy, limit, TimeSpan.FromDays(1))
                    : RateLimitPartition.GetNoLimiter(string.Empty);
            });
        });

        return services;

        static RateLimitPartition<string> Partition(HttpContext context, string policy, int limit, TimeSpan window) =>
            RateLimitPartition.GetFixedWindowLimiter(
                $"{policy}:{context.User.GetUserId() ?? context.Connection.RemoteIpAddress?.ToString()}",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = limit, Window = window }
            );
    }

    /// <summary>
    /// Setup the database context for the application
    /// </summary>
    public static IServiceCollection SetupDatabase(this IServiceCollection services)
    {
        services.AddDbContext<DatabaseContext>(options => options.UseDatabase());
        return services;
    }

    /// <summary>
    /// Setup controllers and routing with lowercase URLs and query strings
    /// </summary>
    public static IServiceCollection SetupRouting(this IServiceCollection services)
    {
        services.AddControllers();
        services.AddRouting(options =>
        {
            options.LowercaseUrls = true;
            options.LowercaseQueryStrings = true;
        });

        return services;
    }

    /// <summary>
    /// Setup Swagger documentation for the API
    /// </summary>
    public static IServiceCollection SetupDocumentation(this IServiceCollection services)
    {
        services.AddEndpointsApiExplorer();
        services.AddSwaggerGen();
        return services;
    }
}
