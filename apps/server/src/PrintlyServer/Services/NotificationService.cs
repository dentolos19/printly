using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using PrintlyServer.Data;
using PrintlyServer.Data.Auth;
using PrintlyServer.Data.Entities;
using PrintlyServer.Hubs;

namespace PrintlyServer.Services;

public interface INotificationService
{
    Task CreateNotificationAsync(
        string userId,
        NotificationType type,
        string title,
        string message,
        Guid? conversationId = null,
        Guid? messageId = null,
        NotificationPriority priority = NotificationPriority.Normal,
        string? actionUrl = null
    );

    Task NotifyAdminsAsync(
        NotificationType type,
        string title,
        string message,
        Guid? conversationId = null,
        NotificationPriority priority = NotificationPriority.Normal
    );

}

public class NotificationService(
    DatabaseContext context,
    IHubContext<ConversationHub> conversationHubContext,
    ILogger<NotificationService> logger,
    IEmailService emailService
) : INotificationService
{
    private readonly DatabaseContext _context = context;
    private readonly IHubContext<ConversationHub> _conversationHubContext = conversationHubContext;
    private readonly ILogger<NotificationService> _logger = logger;
    private readonly IEmailService _emailService = emailService;

    public async Task CreateNotificationAsync(
        string userId,
        NotificationType type,
        string title,
        string message,
        Guid? conversationId = null,
        Guid? messageId = null,
        NotificationPriority priority = NotificationPriority.Normal,
        string? actionUrl = null
    )
    {
        var notification = new Notification
        {
            UserId = userId,
            Type = type,
            Title = title,
            Message = message,
            ConversationId = conversationId,
            MessageId = messageId,
            Priority = priority,
            ActionUrl = actionUrl,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
        };

        await _context.Notifications.AddAsync(notification);
        await _context.SaveChangesAsync();

        // Send via SignalR
        try
        {
            await _conversationHubContext
                .Clients.User(userId)
                .SendAsync(
                    "ReceiveNotification",
                    new
                    {
                        id = notification.Id,
                        type = notification.Type.ToString(),
                        title = notification.Title,
                        message = notification.Message,
                        conversationId = notification.ConversationId,
                        messageId = notification.MessageId,
                        priority = notification.Priority.ToString(),
                        actionUrl = notification.ActionUrl,
                        isRead = false,
                        createdAt = notification.CreatedAt,
                    }
                );
        }
        catch (Exception ex)
        {
            _logger.LogError(
                ex,
                "[NotificationService] Failed to send SignalR notification to UserId: {UserId}",
                userId
            );
        }

        // Check if we should send a digest email
        // Only fires when unread count hits exactly the threshold (10)
        // and we haven't already sent an email for this batch
        try
        {
            const int emailThreshold = 10;
            var unreadCount = await _context.Notifications.CountAsync(n =>
                n.UserId == userId && !n.IsRead && !n.IsDeleted && !n.IsArchived
            );

            if (unreadCount >= emailThreshold)
            {
                var user = await _context.Users.FindAsync(userId);
                if (user != null && !user.UnreadEmailSent && !string.IsNullOrWhiteSpace(user.Email))
                {
                    // Mark that we sent the email BEFORE sending (prevent race conditions)
                    user.UnreadEmailSent = true;
                    await _context.SaveChangesAsync();

                    // Fire and forget the email so it doesn't block notification creation
                    _ = Task.Run(async () =>
                    {
                        await _emailService.SendUnreadDigestAsync(
                            user.Email!,
                            user.DisplayName ?? "",
                            unreadCount
                        );
                    });
                }
            }
        }
        catch (Exception ex)
        {
            // Never let email logic break notification creation
            _logger.LogError(ex, "[NotificationService] Email threshold check failed for user {UserId}", userId);
        }
    }

    public async Task NotifyAdminsAsync(
        NotificationType type,
        string title,
        string message,
        Guid? conversationId = null,
        NotificationPriority priority = NotificationPriority.Normal
    )
    {
        var adminUserIds = await _context.Users.Where(u => u.Role == Roles.Admin).Select(u => u.Id).ToListAsync();

        // The staff inbox lists the conversation as soon as it exists, not after the next refresh
        if (conversationId != null)
        {
            try
            {
                await _conversationHubContext
                    .Clients.Group(ConversationHub.StaffGroupName)
                    .SendAsync("ConversationUpdated", new { conversationId });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[NotificationService] Failed to update the staff inbox");
            }
        }

        foreach (var adminId in adminUserIds)
        {
            await CreateNotificationAsync(
                adminId,
                type,
                title,
                message,
                conversationId,
                null,
                priority,
                conversationId.HasValue ? $"/admin/chat?conversation={conversationId}" : null
            );
        }
    }
}
