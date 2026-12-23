using System.Collections.Concurrent;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using PrintlyServer.Data;
using PrintlyServer.Data.Auth;
using PrintlyServer.Data.Entities;
using PrintlyServer.Services;

namespace PrintlyServer.Hubs;

/// <summary>
/// Real-time hub for support conversations between customers and admins.
/// Handles messaging, typing indicators, read receipts, and status updates.
/// </summary>
[Authorize(Roles = Roles.Admin + "," + Roles.User)]
public class ConversationHub(
    DatabaseContext context,
    ILogger<ConversationHub> logger,
    INotificationService notificationService,
    StorageService storageService,
    RealtimeKitClient realtimeKit
) : Hub
{
    private readonly DatabaseContext _context = context;
    private readonly ILogger<ConversationHub> _logger = logger;
    private readonly INotificationService _notificationService = notificationService;
    private readonly StorageService _storageService = storageService;
    private readonly RealtimeKitClient _realtimeKit = realtimeKit;

    /// <summary>
    /// The conversations each open connection is viewing. Someone with two tabs has two entries, so closing one tab does
    /// not make them look absent in the other.
    /// </summary>
    private static readonly ConcurrentDictionary<string, Viewer> _viewers = new();

    private sealed record Viewer(string UserId, ConcurrentDictionary<Guid, byte> Conversations);

    private const int MaxContentLength = 10_000;

    public static string ConversationGroupName(Guid conversationId) => $"conversation-{conversationId}";

    public const string StaffGroupName = "staff";

    #region Response DTOs

    public record ConversationMessageResponse(
        Guid Id,
        Guid ConversationId,
        Guid ParticipantId,
        string SenderId,
        string SenderName,
        string Content,
        bool IsRead,
        DateTime? ReadAt,
        bool IsEdited,
        DateTime? EditedAt,
        bool IsDeleted,
        DateTime? DeletedAt,
        DateTime CreatedAt,
        Guid? ReplyToMessageId,
        string? ReplyToContent,
        string? ReplyToSenderName,
        // File attachment fields
        Guid? AssetId = null,
        string? FileUrl = null,
        string? FileName = null,
        string? FileType = null,
        long? FileSize = null,
        // Voice message fields
        string? VoiceMessageUrl = null,
        int? VoiceMessageDuration = null
    );

    public record TypingIndicator(Guid ConversationId, string UserId, string UserName, bool IsAdmin);

    public record ReadReceiptResponse(Guid ConversationId, string ReaderId, List<Guid> MessageIds, DateTime ReadAt);

    #endregion

    #region Helpers

    private string? GetUserId()
    {
        return Context.UserIdentifier
            ?? Context.User?.FindFirst("sub")?.Value
            ?? Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    }

    private async Task<bool> IsAdminAsync(string userId)
    {
        var user = await _context.Users.FindAsync(userId);
        return user?.Role == Roles.Admin;
    }

    private async Task<bool> HasConversationAccessAsync(Guid conversationId, string userId, bool isAdmin)
    {
        // A connection can outlive the ban that would refuse its next request
        var user = await _context.Users.FindAsync(userId);
        var conversation = await _context.Conversations.FindAsync(conversationId);
        if (conversation == null || user is not { IsBanned: false })
            return false;

        // Admins can access all support mode conversations
        if (isAdmin && conversation.SupportMode)
            return true;

        // Check if user is the customer (owner) of this conversation
        if (conversation.CustomerId == userId)
            return true;

        // For peer-to-peer conversations, check participant membership
        if (!conversation.SupportMode)
        {
            return await _context.ConversationParticipants.AnyAsync(p =>
                p.ConversationId == conversationId && p.UserId == userId
            );
        }

        // For support conversations, only the customer (checked above) and admins have access.
        // Regular users who are somehow participants but not the customer are denied.
        return false;
    }

    private async Task<string> GetUserDisplayNameAsync(string userId)
    {
        var user = await _context.Users.FindAsync(userId);
        return user?.PublicName ?? "Unknown";
    }

    #endregion

    #region Connection Management

    public override async Task OnConnectedAsync()
    {
        var userId = GetUserId();
        if (!string.IsNullOrEmpty(userId))
        {
            var isAdmin = await IsAdminAsync(userId);
            if (isAdmin)
            {
                await Groups.AddToGroupAsync(Context.ConnectionId, StaffGroupName);
                _logger.LogDebug("[ConversationHub] Added admin {UserId} to staff group", userId);
            }
        }

        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        _viewers.TryRemove(Context.ConnectionId, out _);
        await base.OnDisconnectedAsync(exception);
    }

    #endregion

    #region Conversation Access

    /// <summary>
    /// Join a conversation to receive real-time updates.
    /// Admins are automatically added as participants when they join a support mode conversation
    /// and explicitly indicate they are joining as admin (asAdmin = true).
    /// </summary>
    /// <param name="conversationId">The conversation to join</param>
    /// <param name="asAdmin">Whether to join as admin. Only admins joining from admin context should pass true.</param>
    public async Task JoinConversation(Guid conversationId, bool asAdmin = false)
    {
        var userId = GetUserId();
        if (userId is null)
            throw new HubException("User not authenticated");

        var isAdmin = await IsAdminAsync(userId);

        // Only allow asAdmin=true if user actually has admin role
        var effectiveAsAdmin = asAdmin && isAdmin;

        if (!await HasConversationAccessAsync(conversationId, userId, effectiveAsAdmin))
            throw new HubException("Not authorized to join this conversation");

        // If admin joining a support conversation from admin context, add them as participant
        if (effectiveAsAdmin)
        {
            var conversation = await _context.Conversations.FindAsync(conversationId);
            if (conversation?.SupportMode == true)
            {
                await GetOrAddParticipantAsync(conversationId, userId, isAdmin: true);
            }
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, ConversationGroupName(conversationId));

        _viewers.GetOrAdd(Context.ConnectionId, _ => new Viewer(userId, new())).Conversations[conversationId] = 0;
    }

    /// <summary>
    /// Leave a conversation to stop receiving real-time updates.
    /// </summary>
    public async Task LeaveConversation(Guid conversationId)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, ConversationGroupName(conversationId));
        if (_viewers.TryGetValue(Context.ConnectionId, out var viewer))
            viewer.Conversations.TryRemove(conversationId, out _);
    }

    /// <summary>
    /// Checks if a user is currently viewing a specific conversation.
    /// Used to suppress notifications when the user is already in the chat.
    /// </summary>
    private static bool IsUserInConversation(string userId, Guid conversationId) =>
        _viewers.Values.Any(v => v.UserId == userId && v.Conversations.ContainsKey(conversationId));

    /// <summary>
    /// Notifies people about a message, except those who are looking at the conversation. A message that was already sent
    /// must not fail because a notification did.
    /// </summary>
    private async Task NotifyIfAbsentAsync(
        IEnumerable<string> userIds,
        Guid conversationId,
        Guid messageId,
        string title,
        string message,
        string page
    )
    {
        foreach (var userId in userIds.Where(id => !IsUserInConversation(id, conversationId)))
        {
            try
            {
                await _notificationService.CreateNotificationAsync(
                    userId,
                    NotificationType.NewMessage,
                    title,
                    message,
                    conversationId,
                    messageId,
                    NotificationPriority.Normal,
                    $"{page}?conversation={conversationId}"
                );
            }
            catch (Exception ex)
            {
                _logger.LogWarning(
                    ex,
                    "[ConversationHub] Failed to notify {UserId} about conversation {ConversationId}",
                    userId,
                    conversationId
                );
            }
        }
    }

    #endregion

    #region Messaging

    /// <summary>
    /// Send a message in a conversation. Supports reply-to for quoting previous messages.
    /// </summary>
    public async Task SendMessage(Guid conversationId, string content, Guid? replyToMessageId = null)
    {
        if (string.IsNullOrWhiteSpace(content))
            throw new HubException("Message cannot be empty");

        content = content.Trim();
        await SendAsync(
            conversationId,
            new ConversationMessage { Content = content },
            replyToMessageId,
            assetCategory: null,
            $"sent a message: {(content.Length > 50 ? content[..50] + "..." : content)}"
        );
    }

    /// <summary>
    /// Send a message with a file attachment.
    /// File must be uploaded first via the upload-file endpoint to get the assetId.
    /// </summary>
    /// <remarks>
    /// The stored asset describes the file. What the caller says about it is ignored, because everyone else in the
    /// conversation would open the address they gave.
    /// </remarks>
    public Task SendMessageWithFile(
        Guid conversationId,
        string content,
        Guid assetId,
        string fileUrl,
        string fileName,
        string fileType,
        long fileSize,
        Guid? replyToMessageId = null
    ) =>
        SendAsync(
            conversationId,
            new ConversationMessage { Content = content?.Trim() ?? "", AssetId = assetId },
            replyToMessageId,
            FileCategory(conversationId),
            "sent a file"
        );

    /// <summary>
    /// Send a voice message. Voice file must be uploaded first via the upload-voice endpoint.
    /// </summary>
    public Task SendVoiceMessage(
        Guid conversationId,
        Guid assetId,
        string voiceUrl,
        int duration,
        Guid? replyToMessageId = null
    )
    {
        duration = Math.Clamp(duration, 1, 60 * 60);
        return SendAsync(
            conversationId,
            new ConversationMessage
            {
                Content = $"🎤 Voice message ({FormatDuration(duration)})",
                AssetId = assetId,
                VoiceMessageDuration = duration,
            },
            replyToMessageId,
            VoiceCategory(conversationId),
            $"sent a voice message ({FormatDuration(duration)})"
        );
    }

    /// <summary>
    /// The asset category the upload endpoint gives a conversation's files.
    /// </summary>
    public static string FileCategory(Guid conversationId) => $"conversation-{conversationId}";

    /// <summary>
    /// The asset category the upload endpoint gives a conversation's voice messages.
    /// </summary>
    public static string VoiceCategory(Guid conversationId) => $"conversation-{conversationId}-voice";

    private async Task SendAsync(
        Guid conversationId,
        ConversationMessage message,
        Guid? replyToMessageId,
        string? assetCategory,
        string activity
    )
    {
        var userId = GetUserId() ?? throw new HubException("User not authenticated");
        var isAdmin = await IsAdminAsync(userId);
        if (!await HasConversationAccessAsync(conversationId, userId, isAdmin))
            throw new HubException("Not authorized to send messages in this conversation");
        if (message.Content.Length > MaxContentLength)
            throw new HubException($"Messages can have at most {MaxContentLength} characters");

        var conversation = await _context.Conversations.FirstAsync(c => c.Id == conversationId);
        if (conversation.Status == ConversationStatus.Closed)
            throw new HubException("This conversation is closed");

        if (assetCategory != null)
        {
            var asset =
                await _context.Assets.FirstOrDefaultAsync(a =>
                    a.Id == message.AssetId && a.Category == assetCategory && !a.IsDeleted
                ) ?? throw new HubException("The attachment was not uploaded to this conversation");
            var url = await _storageService.DownloadFileAsync(asset);
            if (message.VoiceMessageDuration != null)
            {
                message.VoiceMessageUrl = url;
            }
            else
            {
                message.FileUrl = url;
                message.FileName = asset.Name;
                message.FileType = asset.Type;
                message.FileSize = asset.Size;
                if (message.Content == "")
                    message.Content = $"📎 {asset.Name}";
            }
        }

        var participant = await GetOrAddParticipantAsync(conversationId, userId, isAdmin);
        conversation = await _context.Conversations.FirstAsync(c => c.Id == conversationId);
        var fromStaff = isAdmin && conversation.SupportMode && conversation.CustomerId != userId;

        var replyTo =
            replyToMessageId == null
                ? null
                : await _context
                    .ConversationMessages.Include(m => m.Participant)
                        .ThenInclude(p => p.User)
                    .FirstOrDefaultAsync(m => m.Id == replyToMessageId && m.ConversationId == conversationId);

        message.ConversationId = conversationId;
        message.ParticipantId = participant.Id;
        message.ReplyToMessageId = replyTo?.Id;
        _context.ConversationMessages.Add(message);

        conversation.LastMessageAt = DateTime.UtcNow;
        if (!fromStaff)
            conversation.UnreadCount++;
        else if (conversation.Status == ConversationStatus.Pending)
            conversation.Status = ConversationStatus.Active;

        await _context.SaveChangesAsync();

        var sender = (await _context.Users.FindAsync(userId))!;
        await Clients
            .Group(ConversationGroupName(conversationId))
            .SendAsync(
                "ConversationMessageReceived",
                new ConversationMessageResponse(
                    message.Id,
                    message.ConversationId,
                    message.ParticipantId,
                    userId,
                    sender.PublicName,
                    message.Content,
                    message.IsRead,
                    message.ReadAt,
                    message.IsEdited,
                    message.EditedAt,
                    message.IsDeleted,
                    message.DeletedAt,
                    message.CreatedAt,
                    message.ReplyToMessageId,
                    replyTo?.Content,
                    replyTo?.Participant.User.PublicName,
                    message.AssetId,
                    message.FileUrl,
                    message.FileName,
                    message.FileType,
                    message.FileSize,
                    message.VoiceMessageUrl,
                    message.VoiceMessageDuration
                )
            );

        if (fromStaff)
        {
            await NotifyIfAbsentAsync(
                [conversation.CustomerId],
                conversationId,
                message.Id,
                "New Reply from Support",
                $"{sender.PublicName} replied to your conversation",
                "/chat"
            );
        }
        else if (conversation.SupportMode)
        {
            await Clients
                .Group(StaffGroupName)
                .SendAsync(
                    "ConversationUpdated",
                    new
                    {
                        conversationId,
                        triggeredBy = userId,
                        lastMessageAt = conversation.LastMessageAt,
                    }
                );
            await NotifyIfAbsentAsync(
                await _context.Users.Where(u => u.Role == Roles.Admin && u.Id != userId).Select(u => u.Id).ToListAsync(),
                conversationId,
                message.Id,
                "New Customer Message",
                $"{sender.ContactName} {activity}",
                "/admin/chat"
            );
        }
        else
        {
            // Staff have no access to a conversation between two people, so only they hear about it
            await NotifyIfAbsentAsync(
                await _context
                    .ConversationParticipants.Where(p => p.ConversationId == conversationId && p.UserId != userId)
                    .Select(p => p.UserId)
                    .ToListAsync(),
                conversationId,
                message.Id,
                "New Message",
                $"{sender.PublicName} {activity}",
                "/chat"
            );
        }
    }

    private async Task<ConversationParticipant> GetOrAddParticipantAsync(Guid conversationId, string userId, bool isAdmin)
    {
        Task<ConversationParticipant?> Find() =>
            _context.ConversationParticipants.FirstOrDefaultAsync(p =>
                p.ConversationId == conversationId && p.UserId == userId
            );

        if (await Find() is { } existing)
            return existing;

        try
        {
            var participant = new ConversationParticipant
            {
                ConversationId = conversationId,
                UserId = userId,
                Role = isAdmin ? ConversationParticipantRole.Admin : ConversationParticipantRole.Member,
            };
            _context.ConversationParticipants.Add(participant);
            await _context.SaveChangesAsync();
            return participant;
        }
        catch (DbUpdateException)
        {
            // Another request added the same participant first
            _context.ChangeTracker.Clear();
            return await Find() ?? throw new HubException("Failed to create participant record");
        }
    }

    private static string FormatDuration(int seconds)
    {
        var minutes = seconds / 60;
        var secs = seconds % 60;
        return $"{minutes}:{secs:D2}";
    }

    /// <summary>
    /// Edit a message you previously sent. Only the sender can edit their own messages.
    /// </summary>
    public async Task EditMessage(Guid messageId, string newContent)
    {
        var userId = GetUserId();
        if (userId is null)
            throw new HubException("User not authenticated");

        if (string.IsNullOrWhiteSpace(newContent))
            throw new HubException("Message cannot be empty");
        if (newContent.Length > MaxContentLength)
            throw new HubException($"Messages can have at most {MaxContentLength} characters");

        var message = await _context
            .ConversationMessages.Include(m => m.Participant)
            .FirstOrDefaultAsync(m => m.Id == messageId);

        if (message is null)
            throw new HubException("Message not found");

        var isAdmin = await IsAdminAsync(userId);
        if (!await HasConversationAccessAsync(message.ConversationId, userId, isAdmin))
            throw new HubException("Not authorized to edit messages in this conversation");

        if (message.Participant.UserId != userId)
            throw new HubException("You can only edit your own messages");

        if (message.IsDeleted)
            throw new HubException("Cannot edit a deleted message");

        message.Content = newContent.Trim();
        message.IsEdited = true;
        message.EditedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        await Clients
            .Group(ConversationGroupName(message.ConversationId))
            .SendAsync(
                "ConversationMessageEdited",
                new
                {
                    id = message.Id,
                    conversationId = message.ConversationId,
                    content = message.Content,
                    isEdited = message.IsEdited,
                    editedAt = message.EditedAt,
                }
            );

        _logger.LogDebug("[ConversationHub] Message {MessageId} edited by {UserId}", messageId, userId);
    }

    /// <summary>
    /// Delete a message you previously sent. This is a soft delete,
    /// the message content is replaced with a placeholder.
    /// </summary>
    public async Task DeleteMessage(Guid messageId)
    {
        var userId = GetUserId();
        if (userId is null)
            throw new HubException("User not authenticated");

        var message = await _context
            .ConversationMessages.Include(m => m.Participant)
            .FirstOrDefaultAsync(m => m.Id == messageId);

        if (message is null)
            throw new HubException("Message not found");

        var isAdmin = await IsAdminAsync(userId);
        if (!await HasConversationAccessAsync(message.ConversationId, userId, isAdmin))
            throw new HubException("Not authorized to delete messages in this conversation");

        if (message.Participant.UserId != userId)
            throw new HubException("You can only delete your own messages");

        if (message.IsDeleted)
            throw new HubException("Message is already deleted");

        message.IsDeleted = true;
        message.DeletedAt = DateTime.UtcNow;
        message.Content = "This message was deleted";

        // The file goes with the message, or its public address would keep working
        await _context.Assets.Where(a => a.Id == message.AssetId).ExecuteUpdateAsync(s => s.SetProperty(a => a.IsDeleted, true));

        await _context.SaveChangesAsync();

        await Clients
            .Group(ConversationGroupName(message.ConversationId))
            .SendAsync(
                "ConversationMessageDeleted",
                new
                {
                    id = message.Id,
                    conversationId = message.ConversationId,
                    isDeleted = true,
                    deletedAt = message.DeletedAt,
                }
            );

        _logger.LogDebug("[ConversationHub] Message {MessageId} deleted by {UserId}", messageId, userId);
    }

    #endregion

    #region Read Receipts

    /// <summary>
    /// Mark all unread messages in a conversation as read.
    /// Broadcasts the read receipt to all participants so they see the double check marks.
    /// </summary>
    public async Task MarkConversationRead(Guid conversationId)
    {
        var userId = GetUserId();
        if (userId is null)
            throw new HubException("User not authenticated");

        var isAdmin = await IsAdminAsync(userId);
        if (!await HasConversationAccessAsync(conversationId, userId, isAdmin))
            throw new HubException("Not authorized to mark read");

        var conversation = await _context.Conversations.FirstAsync(c => c.Id == conversationId);
        var readMessages = await MarkReadAsync(_context, conversation, userId);
        if (readMessages.Count == 0)
            return;

        var response = new ReadReceiptResponse(
            conversationId,
            userId,
            readMessages.Select(m => m.Id).ToList(),
            readMessages[0].ReadAt!.Value
        );

        await Clients.Group(ConversationGroupName(conversationId)).SendAsync("ConversationMessagesRead", response);

        _logger.LogDebug(
            "[ConversationHub] {UserId} marked {Count} messages as read in {ConversationId}",
            userId,
            readMessages.Count,
            conversationId
        );
    }

    /// <summary>
    /// Marks the messages a reader has now seen. Staff share one inbox, so a colleague opening a conversation does not
    /// mean that the customer read the replies.
    /// </summary>
    internal static async Task<List<ConversationMessage>> MarkReadAsync(
        DatabaseContext context,
        Conversation conversation,
        string readerId
    )
    {
        var asStaff = conversation.SupportMode && conversation.CustomerId != readerId;
        var messages = await context
            .ConversationMessages.Where(m =>
                m.ConversationId == conversation.Id
                && !m.IsRead
                && (asStaff ? m.Participant.UserId == conversation.CustomerId : m.Participant.UserId != readerId)
            )
            .ToListAsync();

        var now = DateTime.UtcNow;
        foreach (var message in messages)
        {
            message.IsRead = true;
            message.ReadAt = now;
        }
        if (asStaff)
            conversation.UnreadCount = 0;

        await context.SaveChangesAsync();
        return messages;
    }

    #endregion

    #region Typing Indicators

    /// <summary>
    /// Broadcast that the user started typing. This is an ephemeral event,
    /// not persisted to the database.
    /// </summary>
    public Task StartTyping(Guid conversationId) => SendTypingAsync(conversationId, "UserStartedTyping");

    /// <summary>
    /// Broadcast that the user stopped typing. This is an ephemeral event,
    /// not persisted to the database.
    /// </summary>
    public Task StopTyping(Guid conversationId) => SendTypingAsync(conversationId, "UserStoppedTyping");

    private async Task SendTypingAsync(Guid conversationId, string message)
    {
        var userId = GetUserId() ?? throw new HubException("User not authenticated");
        var isAdmin = await IsAdminAsync(userId);
        if (!await HasConversationAccessAsync(conversationId, userId, isAdmin))
            throw new HubException("Not authorized to type in this conversation");

        var indicator = new TypingIndicator(conversationId, userId, await GetUserDisplayNameAsync(userId), isAdmin);
        await Clients
            .GroupExcept(ConversationGroupName(conversationId), Context.ConnectionId)
            .SendAsync(message, indicator);

        var conversation = await _context.Conversations.FindAsync(conversationId);
        if (!isAdmin && conversation?.SupportMode == true)
            await Clients.Group(StaffGroupName).SendAsync(message, indicator);
    }

    #endregion

    #region Calling

    /// <summary>
    /// Initiates a voice or video call in a conversation.
    /// Creates a call log, notifies all participants, and returns the call ID.
    /// </summary>
    public async Task<Guid> InitiateCall(Guid conversationId, CallType callType)
    {
        var userId = GetUserId();
        if (userId is null)
            throw new HubException("User not authenticated");

        var isAdmin = await IsAdminAsync(userId);
        if (!await HasConversationAccessAsync(conversationId, userId, isAdmin))
            throw new HubException("Not authorized to initiate call in this conversation");

        var targetConversation = await _context.Conversations.FirstAsync(c => c.Id == conversationId);
        if (targetConversation.Status == ConversationStatus.Closed)
            throw new HubException("This conversation is closed");

        var participants = await _context
            .ConversationParticipants.Where(p => p.ConversationId == conversationId)
            .ToListAsync();

        if (!_realtimeKit.IsConfigured)
            throw new HubException("Calls are not available");

        var callLogId = Guid.NewGuid();
        var meetingId = await _realtimeKit.CreateMeetingAsync(
            callType == CallType.Video ? "Video Call" : "Voice Call"
        );

        var callLog = new CallLog
        {
            Id = callLogId,
            ConversationId = conversationId,
            InitiatorId = userId,
            Type = callType,
            Status = CallStatus.Ongoing, // Start as ongoing since initiator auto-joins
            StartedAt = DateTime.UtcNow,
            MeetingId = meetingId,
            Participants = participants
                .Select(p => new CallParticipant
                {
                    Id = Guid.NewGuid(),
                    CallLogId = callLogId,
                    UserId = p.UserId,
                    DidAnswer = p.UserId == userId,
                    JoinedAt = p.UserId == userId ? DateTime.UtcNow : null,
                })
                .ToList(),
        };

        _context.CallLogs.Add(callLog);

        var initiatorParticipant = participants.FirstOrDefault(p => p.UserId == userId);
        ConversationMessage? callMessage = null;
        if (initiatorParticipant is not null)
        {
            callMessage = new ConversationMessage
            {
                Id = Guid.NewGuid(),
                ConversationId = conversationId,
                ParticipantId = initiatorParticipant.Id,
                Content = callType == CallType.Audio ? "Voice call" : "Video call",
                IsCallMessage = true,
                CallLogId = callLog.Id,
                CreatedAt = DateTime.UtcNow,
                IsRead = false,
            };

            _context.ConversationMessages.Add(callMessage);

            var conversation = await _context.Conversations.FindAsync(conversationId);
            if (conversation is not null)
            {
                conversation.LastMessageAt = DateTime.UtcNow;
            }
        }

        await _context.SaveChangesAsync();

        var initiatorName = await GetUserDisplayNameAsync(userId);

        // Broadcast the call message to all participants
        if (callMessage is not null)
        {
            await Clients
                .Group(ConversationGroupName(conversationId))
                .SendAsync(
                    "ConversationMessageReceived",
                    new
                    {
                        callMessage.Id,
                        callMessage.ConversationId,
                        callMessage.ParticipantId,
                        SenderId = userId,
                        SenderName = initiatorName,
                        callMessage.Content,
                        callMessage.IsRead,
                        ReadAt = (DateTime?)null,
                        callMessage.IsEdited,
                        EditedAt = (DateTime?)null,
                        callMessage.IsDeleted,
                        DeletedAt = (DateTime?)null,
                        callMessage.CreatedAt,
                        ReplyToMessageId = (Guid?)null,
                        ReplyToContent = (string?)null,
                        ReplyToSenderName = (string?)null,
                        FileUrl = (string?)null,
                        FileName = (string?)null,
                        FileType = (string?)null,
                        FileSize = (int?)null,
                        VoiceMessageUrl = (string?)null,
                        VoiceMessageDuration = (int?)null,
                        callMessage.IsCallMessage,
                        callMessage.CallLogId,
                    }
                );
        }

        var incomingCallPayload = new
        {
            CallId = callLog.Id,
            ConversationId = conversationId,
            InitiatorId = userId,
            InitiatorName = initiatorName,
            CallType = callType,
            Status = CallStatus.Ringing,
        };

        // Send to conversation group
        await Clients.Group(ConversationGroupName(conversationId)).SendAsync("IncomingCall", incomingCallPayload);

        // Also send directly to all participants (in case they haven't joined the group yet)
        var participantUserIds = participants.Select(p => p.UserId).Where(id => id != userId).ToList();
        if (participantUserIds.Count > 0)
        {
            await Clients.Users(participantUserIds).SendAsync("IncomingCall", incomingCallPayload);
        }

        _logger.LogInformation(
            "[ConversationHub] Call initiated by {UserId} in conversation {ConversationId}, callId: {CallId}",
            userId,
            conversationId,
            callLogId
        );

        return callLogId;
    }

    /// <summary>
    /// Answers an incoming call and marks the participant as joined.
    /// </summary>
    public async Task AnswerCall(Guid callId)
    {
        var userId = GetUserId();
        if (userId is null)
            throw new HubException("User not authenticated");

        var callLog = await _context.CallLogs.Include(c => c.Participants).FirstOrDefaultAsync(c => c.Id == callId);

        if (callLog is null)
            throw new HubException("Call not found");

        var participant = callLog.Participants.FirstOrDefault(p => p.UserId == userId);
        if (participant is null)
            throw new HubException("Not a participant in this call");
        if (callLog.EndedAt != null)
            throw new HubException("This call has ended");

        participant.DidAnswer = true;
        participant.JoinedAt = DateTime.UtcNow;

        if (callLog.Status == CallStatus.Ringing)
        {
            callLog.Status = CallStatus.Ongoing;
        }

        await _context.SaveChangesAsync();

        var userName = await GetUserDisplayNameAsync(userId);

        await Clients
            .Group(ConversationGroupName(callLog.ConversationId))
            .SendAsync(
                "UserJoinedCall",
                new
                {
                    CallId = callId,
                    UserId = userId,
                    UserName = userName,
                    JoinedAt = participant.JoinedAt,
                }
            );

        _logger.LogInformation("[ConversationHub] User {UserId} answered call {CallId}", userId, callId);
    }

    /// <summary>
    /// Declines an incoming call. If all non-initiator participants decline, marks call as Declined.
    /// </summary>
    public async Task DeclineCall(Guid callId)
    {
        var userId = GetUserId();
        if (userId is null)
            throw new HubException("User not authenticated");

        var callLog = await _context
            .CallLogs.Include(c => c.Participants)
            .FirstOrDefaultAsync(c => c.Id == callId);

        if (callLog is null)
            throw new HubException("Call not found");

        var participant = callLog.Participants.FirstOrDefault(p => p.UserId == userId);
        if (participant is null)
            throw new HubException("Not a participant in this call");

        if (callLog.EndedAt != null)
            return;

        var allDeclined = callLog.Participants.Where(p => p.UserId != callLog.InitiatorId).All(p => !p.DidAnswer);

        if (userId == callLog.InitiatorId || allDeclined)
        {
            callLog.Status = CallStatus.Declined;
            callLog.EndedAt = DateTime.UtcNow;

            var callMessage = await _context.ConversationMessages.FirstOrDefaultAsync(m => m.CallLogId == callId);
            if (callMessage is not null)
            {
                callMessage.Content =
                    callLog.Type == CallType.Audio ? "Voice call • Declined" : "Video call • Declined";

                // Broadcast the updated call message
                await Clients
                    .Group(ConversationGroupName(callLog.ConversationId))
                    .SendAsync(
                        "ConversationMessageEdited",
                        new
                        {
                            Id = callMessage.Id,
                            ConversationId = callLog.ConversationId,
                            Content = callMessage.Content,
                            IsEdited = false,
                            EditedAt = (DateTime?)null,
                        }
                    );
            }
        }

        await _context.SaveChangesAsync();
        if (callLog.EndedAt != null)
            await EndMeetingAsync(callLog);

        await Clients
            .Group(ConversationGroupName(callLog.ConversationId))
            .SendAsync(
                "CallDeclined",
                new
                {
                    CallId = callId,
                    UserId = userId,
                    Status = callLog.Status,
                }
            );

        _logger.LogInformation("[ConversationHub] User {UserId} declined call {CallId}", userId, callId);
    }

    /// <summary>
    /// Ends a call or leaves the call. If all participants have left or initiator leaves,
    /// marks the call as completed and calculates duration.
    /// </summary>
    public async Task EndCall(Guid callId)
    {
        var userId = GetUserId();
        if (userId is null)
            throw new HubException("User not authenticated");

        var callLog = await _context
            .CallLogs.Include(c => c.Participants)
            .FirstOrDefaultAsync(c => c.Id == callId);

        if (callLog is null)
            throw new HubException("Call not found");

        var participant = callLog.Participants.FirstOrDefault(p => p.UserId == userId);
        if (participant is null)
            throw new HubException("Not a participant in this call");

        participant.LeftAt = DateTime.UtcNow;

        var allLeft = callLog.Participants.All(p => p.LeftAt != null);
        var initiatorLeft = userId == callLog.InitiatorId;
        var ends = callLog.EndedAt == null && (allLeft || initiatorLeft);

        if (ends)
        {
            callLog.EndedAt = DateTime.UtcNow;

            var firstAnswer = callLog
                .Participants.Where(p => p.UserId != callLog.InitiatorId && p.JoinedAt != null)
                .OrderBy(p => p.JoinedAt)
                .FirstOrDefault();

            if (firstAnswer?.JoinedAt != null)
            {
                callLog.DurationSeconds = (int)(callLog.EndedAt.Value - firstAnswer.JoinedAt.Value).TotalSeconds;
                callLog.Status = CallStatus.Completed;
            }
            else
            {
                callLog.Status = CallStatus.Missed;
                callLog.DurationSeconds = null;
            }

            var callMessage = await _context.ConversationMessages.FirstOrDefaultAsync(m => m.CallLogId == callId);

            if (callMessage is not null)
            {
                string statusText;
                if (callLog.Status == CallStatus.Missed)
                {
                    statusText = "Missed";
                }
                else if (callLog.DurationSeconds.HasValue)
                {
                    var minutes = callLog.DurationSeconds.Value / 60;
                    var seconds = callLog.DurationSeconds.Value % 60;
                    statusText = $"{minutes}m {seconds}s";
                }
                else
                {
                    statusText = "Ended";
                }

                callMessage.Content =
                    callLog.Type == CallType.Audio ? $"Voice call • {statusText}" : $"Video call • {statusText}";

                // Broadcast the updated call message
                await Clients
                    .Group(ConversationGroupName(callLog.ConversationId))
                    .SendAsync(
                        "ConversationMessageEdited",
                        new
                        {
                            Id = callMessage.Id,
                            ConversationId = callLog.ConversationId,
                            Content = callMessage.Content,
                            IsEdited = false, // Not a user edit
                            EditedAt = (DateTime?)null,
                        }
                    );
            }
        }

        await _context.SaveChangesAsync();
        if (ends)
            await EndMeetingAsync(callLog);

        var userName = await GetUserDisplayNameAsync(userId);

        await Clients
            .Group(ConversationGroupName(callLog.ConversationId))
            .SendAsync(
                "UserLeftCall",
                new
                {
                    CallId = callId,
                    UserId = userId,
                    UserName = userName,
                    LeftAt = participant.LeftAt,
                }
            );

        if (ends)
        {
            await Clients
                .Group(ConversationGroupName(callLog.ConversationId))
                .SendAsync(
                    "CallEnded",
                    new
                    {
                        CallId = callId,
                        Duration = callLog.DurationSeconds,
                        Status = callLog.Status,
                    }
                );
        }

        _logger.LogInformation("[ConversationHub] User {UserId} left call {CallId}", userId, callId);
    }

    /// <summary>
    /// Closes the call's meeting. The call has already ended for everyone in Printly, so a failure here only leaves an
    /// empty meeting behind.
    /// </summary>
    private async Task EndMeetingAsync(CallLog callLog)
    {
        if (string.IsNullOrEmpty(callLog.MeetingId))
            return;

        try
        {
            await _realtimeKit.EndMeetingAsync(callLog.MeetingId);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            _logger.LogWarning(ex, "[ConversationHub] Failed to close the meeting of call {CallId}", callLog.Id);
        }
    }

    #endregion
}
