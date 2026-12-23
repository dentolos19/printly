using PrintlyServer.Extensions;
using PrintlyServer.Hubs;
using PrintlyServer.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.SetupProxy();
builder.Services.SetupCors();
builder.Services.SetupCommunications(builder.Environment);
builder.Services.SetupAuth(builder.Environment);
builder.Services.SetupRateLimits();
builder.Services.SetupDatabase();
builder.Services.SetupRouting();
builder.Services.SetupDocumentation();

builder.Services.AddHttpClient<OpenRouterClient>(OpenRouterClient.Configure);
builder.Services.AddHttpClient<RealtimeKitClient>(RealtimeKitClient.Configure);
builder.Services.AddScoped<IdentityService>();
builder.Services.AddScoped<StorageService>();
builder.Services.AddScoped<ModelDetectionService>();
builder.Services.AddScoped<GenerativeService>();
builder.Services.AddScoped<CopyrightService>();
builder.Services.AddScoped<ChatService>();
builder.Services.AddScoped<INotificationService, NotificationService>();
builder.Services.AddSingleton<IEmailService, EmailService>();
builder.Services.AddHostedService<NotificationCleanupService>();

var app = builder.Build();

app.SetupProxy();
app.UsePathBase("/api");

app.SetupMiddlewares();
app.SetupCors();
app.SetupAuth();
app.SetupDocumentation();

await app.SetupProductionAsync();
await app.SetupDevelopmentAsync();
await app.SetupRolesAsync();

app.MapControllers();
app.MapHubs();
app.MapHealth();

app.Run();
