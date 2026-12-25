using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.EntityFrameworkCore;
using PrintlyServer.Data.Entities;
using PrintlyServer.Services;

namespace PrintlyServer.Tests;

public class ConversationTests(ServerFixture server)
{
    private static readonly byte[] Png = Convert.FromBase64String(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
    );

    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    private async Task<HubConnection> Connect(Account account)
    {
        var connection = new HubConnectionBuilder()
            .WithUrl(
                $"{ServerFixture.AppUrl}/api/hubs/conversation",
                options =>
                {
                    options.AccessTokenProvider = () => Task.FromResult<string?>(account.Tokens.AccessToken);
                    options.HttpMessageHandlerFactory = _ => server.Server.CreateHandler();
                    options.Transports = HttpTransportType.LongPolling;
                }
            )
            .Build();
        await connection.StartAsync(Cancel);
        return connection;
    }

    private Task<Conversation> SupportConversation(Account customer) =>
        server.Save(
            new Conversation { Subject = "Help", CustomerId = customer.Id, SupportMode = true }
        );

    private Task<Conversation> PeerConversation(Account first, Account second) =>
        server.Save(
            new Conversation
            {
                CustomerId = first.Id,
                Participants =
                [
                    new ConversationParticipant { UserId = first.Id },
                    new ConversationParticipant { UserId = second.Id },
                ],
            }
        );

    private static async Task<JsonElement> Upload(Account account, Guid conversationId)
    {
        var file = new ByteArrayContent(Png);
        file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        using var form = new MultipartFormDataContent { { file, "file", "photo.png" } };
        var response = await account.Client.PostAsync($"conversation/{conversationId}/upload-file", form, Cancel);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>(Cancel);
    }

    private Task<List<ConversationMessage>> Messages(Guid conversationId) =>
        server.Database(database =>
            database.ConversationMessages.Where(m => m.ConversationId == conversationId).OrderBy(m => m.CreatedAt).ToListAsync(Cancel)
        );

    [Fact]
    public async Task TheChatbotUsesTheConfiguredModelWhateverTheBrowserAsksFor()
    {
        var customer = await server.SignUp();

        var response = await customer.Client.PostAsJsonAsync("chatbot/message", new { message = "Hi", model = "openai/gpt-4o" }, Cancel);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await server.Database(database =>
            database.ChatbotMessages.Where(m => m.UserId == customer.Id && m.Role == "assistant").Select(m => m.Model).SingleAsync()
        );
        Assert.Equal("test/text", model);
        Assert.Equal(HttpStatusCode.NotFound, (await customer.Client.GetAsync("chatbot/models", Cancel)).StatusCode);
    }

    [Fact]
    public async Task AttachmentsAreDescribedByTheServer()
    {
        var customer = await server.SignUp();
        var conversation = await SupportConversation(customer);
        var file = await Upload(customer, conversation.Id);
        await using var hub = await Connect(customer);

        await hub.InvokeCoreAsync(
            "SendMessageWithFile",
            [conversation.Id, "", file.GetProperty("assetId").GetGuid(), "https://evil.test/login", "invoice.pdf", "application/pdf", 1L, null],
            Cancel
        );

        var message = Assert.Single(await Messages(conversation.Id));
        Assert.Equal(file.GetProperty("fileUrl").GetString(), message.FileUrl);
        Assert.StartsWith(ServerFixture.AppUrl, message.FileUrl);
        Assert.Equal("photo.png", message.FileName);
        Assert.Equal("image/png", message.FileType);
        Assert.Equal(Png.Length, message.FileSize);
    }

    [Fact]
    public async Task AttachmentsFromElsewhereAreRefused()
    {
        var customer = await server.SignUp();
        var conversation = await SupportConversation(customer);
        var other = await SupportConversation(customer);
        var file = await Upload(customer, other.Id);
        await using var hub = await Connect(customer);

        await Assert.ThrowsAsync<HubException>(() =>
            hub.InvokeCoreAsync(
                "SendVoiceMessage",
                [conversation.Id, file.GetProperty("assetId").GetGuid(), "https://evil.test/a.mp3", 5, null],
                Cancel
            )
        );
        Assert.Empty(await Messages(conversation.Id));
    }

    [Fact]
    public async Task OutsidersCannotUseAConversation()
    {
        var customer = await server.SignUp();
        var outsider = await server.SignUp();
        var conversation = await SupportConversation(customer);
        await using var hub = await Connect(outsider);

        foreach (
            var (method, arguments) in new (string, object?[])[]
            {
                ("JoinConversation", [conversation.Id, true]),
                ("SendMessage", [conversation.Id, "Hello", null]),
                ("StartTyping", [conversation.Id]),
                ("StopTyping", [conversation.Id]),
                ("MarkConversationRead", [conversation.Id]),
                ("InitiateCall", [conversation.Id, CallType.Audio]),
            }
        )
            await Assert.ThrowsAsync<HubException>(() => hub.InvokeCoreAsync(method, typeof(object), arguments, Cancel));

        var response = await outsider.Client.GetAsync($"conversation/{conversation.Id}/messages", Cancel);
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task StaffDoNotSeeConversationsBetweenPeople()
    {
        var admin = await server.SignUpAdmin();
        var sender = await server.SignUp(name: "Ada");
        var recipient = await server.SignUp();
        var conversation = await PeerConversation(sender, recipient);
        await using var hub = await Connect(sender);

        await hub.InvokeAsync("SendMessage", conversation.Id, "A secret", null, Cancel);

        var notifications = await server.Database(database =>
            database.Notifications.Where(n => n.ConversationId == conversation.Id).ToListAsync(Cancel)
        );
        Assert.Equal(recipient.Id, Assert.Single(notifications).UserId);
        Assert.Equal("Ada sent a message: A secret", notifications[0].Message);

        var response = await admin.Client.GetAsync($"conversation/{conversation.Id}/messages", Cancel);
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task StaffHearAboutSupportMessages()
    {
        var admin = await server.SignUpAdmin();
        var customer = await server.SignUp(name: "Ada");
        var conversation = await SupportConversation(customer);
        await using var hub = await Connect(customer);

        await hub.InvokeAsync("SendMessage", conversation.Id, "Hello", null, Cancel);

        var notification = await server.Database(database =>
            database.Notifications.SingleAsync(n => n.ConversationId == conversation.Id && n.UserId == admin.Id, Cancel)
        );
        Assert.Equal($"/admin/chat?conversation={conversation.Id}", notification.ActionUrl);

        var messages = await admin.Client.GetFromJsonAsync<JsonElement>($"conversation/{conversation.Id}/messages", Cancel);
        Assert.Equal("Hello", messages[0].GetProperty("content").GetString());
    }

    [Fact]
    public async Task CustomersDoNotSeeStaffEmailAddresses()
    {
        var admin = await server.SignUpAdmin();
        var customer = await server.SignUp();
        var conversation = await SupportConversation(customer);
        await using var hub = await Connect(admin);
        await hub.InvokeAsync("SendMessage", conversation.Id, "Hello", null, Cancel);

        var conversations = await customer.Client.GetStringAsync("conversation", Cancel);
        var messages = await customer.Client.GetStringAsync($"conversation/{conversation.Id}/messages", Cancel);

        Assert.Contains("Hello", conversations);
        Assert.DoesNotContain(admin.Email, conversations);
        Assert.DoesNotContain(admin.Email, messages);
    }

    [Fact]
    public async Task LongConversationsLoadTheLatestMessages()
    {
        var customer = await server.SignUp();
        var conversation = await SupportConversation(customer);
        var participant = await server.Save(
            new ConversationParticipant { ConversationId = conversation.Id, UserId = customer.Id }
        );
        for (var i = 1; i <= 5; i++)
        {
            await server.Save(
                new ConversationMessage
                {
                    ConversationId = conversation.Id,
                    ParticipantId = participant.Id,
                    Content = $"{i}",
                }
            );
        }

        var messages = await customer.Client.GetFromJsonAsync<JsonElement>(
            $"conversation/{conversation.Id}/messages?take=2",
            Cancel
        );

        Assert.Equal(["4", "5"], messages.EnumerateArray().Select(m => m.GetProperty("content").GetString()));
    }

    [Fact]
    public async Task DeletingAMessageRemovesItsFile()
    {
        var customer = await server.SignUp();
        var conversation = await SupportConversation(customer);
        var file = await Upload(customer, conversation.Id);
        var assetId = file.GetProperty("assetId").GetGuid();
        await using var hub = await Connect(customer);
        await hub.InvokeCoreAsync("SendMessageWithFile", [conversation.Id, "", assetId, "", "", "", 0L, null], Cancel);

        await hub.InvokeAsync("DeleteMessage", (await Messages(conversation.Id))[0].Id, Cancel);

        var asset = await server.Anonymous().GetAsync($"asset/{assetId}/file", Cancel);
        Assert.Equal(HttpStatusCode.NotFound, asset.StatusCode);
        var messages = await customer.Client.GetFromJsonAsync<JsonElement>($"conversation/{conversation.Id}/messages", Cancel);
        Assert.Equal(JsonValueKind.Null, messages[0].GetProperty("fileUrl").ValueKind);
    }

    [Fact]
    public async Task UnansweredCallsAreMissedAndEndedCallsStayEnded()
    {
        var caller = await server.SignUp();
        var callee = await server.SignUp();
        var conversation = await PeerConversation(caller, callee);
        await using var callerHub = await Connect(caller);
        await using var calleeHub = await Connect(callee);

        var callId = await callerHub.InvokeAsync<Guid>("InitiateCall", conversation.Id, CallType.Audio, Cancel);
        var token = await callee.Client.PostAsync($"conversation/call/{callId}/token", null, Cancel);
        Assert.Equal(HttpStatusCode.OK, token.StatusCode);
        await callerHub.InvokeAsync("EndCall", callId, Cancel);

        await Assert.ThrowsAsync<HubException>(() => calleeHub.InvokeAsync("AnswerCall", callId, Cancel));
        await calleeHub.InvokeAsync("DeclineCall", callId, Cancel);
        token = await callee.Client.PostAsync($"conversation/call/{callId}/token", null, Cancel);
        Assert.Equal(HttpStatusCode.Conflict, token.StatusCode);
        var call = await server.Database(d => d.CallLogs.SingleAsync(c => c.Id == callId, Cancel));
        Assert.Equal(CallStatus.Missed, call.Status);

        // The callee joined once, as themselves, and only with a voice preset. Ending the call closed the meeting.
        var requests = server.Meetings.Requests.Where(r => r.Path.StartsWith($"meetings/{call.MeetingId}", StringComparison.Ordinal)).ToList();
        Assert.Equal(2, requests.Count);
        Assert.Equal(callee.Id, requests[0].Body.GetProperty("custom_participant_id").GetString());
        Assert.Equal("voice_call", requests[0].Body.GetProperty("preset_name").GetString());
        Assert.Equal(HttpMethod.Patch, requests[1].Method);
        Assert.Equal("INACTIVE", requests[1].Body.GetProperty("status").GetString());
    }

    [Fact]
    public async Task SupportConversationsOnlyLinkToTheCustomersOrder()
    {
        var owner = await server.SignUp();
        var customer = await server.SignUp();
        var order = await server.Save(new Order { UserId = owner.Id });

        var response = await customer.Client.PostAsJsonAsync(
            "conversation/support",
            new { subject = "Help", orderId = order.Id },
            Cancel
        );

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public void DigestsEncodeTheName()
    {
        var html = EmailService.UnreadDigest("<a href=\"https://evil.test\">Click</a>", 10, ServerFixture.AppUrl);

        Assert.DoesNotContain("evil.test\">", html);
        Assert.Contains($"href=\"{ServerFixture.AppUrl}/notifications\"", html);
    }

    [Fact]
    public async Task EachSideCountsWhatItHasNotRead()
    {
        var admin = await server.SignUpAdmin();
        var colleague = await server.SignUpAdmin();
        var customer = await server.SignUp();
        var conversation = await SupportConversation(customer);
        await using var customerHub = await Connect(customer);
        await using var adminHub = await Connect(admin);
        await using var colleagueHub = await Connect(colleague);

        async Task<int> Unread(Account account, string query = "")
        {
            var conversations = await account.Client.GetFromJsonAsync<JsonElement>($"conversation{query}", Cancel);
            return conversations
                .EnumerateArray()
                .Single(c => c.GetProperty("id").GetGuid() == conversation.Id)
                .GetProperty("unreadCount")
                .GetInt32();
        }

        await customerHub.InvokeAsync("SendMessage", conversation.Id, "Hello", null, Cancel);
        Assert.Equal(0, await Unread(customer));
        Assert.Equal(1, await Unread(admin, "?includeAllForStaff=true"));

        await adminHub.InvokeAsync("SendMessage", conversation.Id, "Hi", null, Cancel);
        await colleagueHub.InvokeAsync("MarkConversationRead", conversation.Id, Cancel);
        Assert.Equal(0, await Unread(admin, "?includeAllForStaff=true"));

        // A colleague saw the reply, but the customer has not
        Assert.Equal(1, await Unread(customer));
        Assert.False((await Messages(conversation.Id))[1].IsRead);

        await customer.Client.PostAsync($"conversation/{conversation.Id}/read", null, Cancel);
        Assert.Equal(0, await Unread(customer));
        Assert.True((await Messages(conversation.Id))[1].IsRead);
    }

    [Fact]
    public async Task ClosedConversationsTakeNoMessages()
    {
        var admin = await server.SignUpAdmin();
        var customer = await server.SignUp();
        var conversation = await SupportConversation(customer);
        await using var hub = await Connect(customer);
        var closed = await admin.Client.PatchAsJsonAsync($"conversation/{conversation.Id}/status", new { status = 3 }, Cancel);
        Assert.Equal(HttpStatusCode.NoContent, closed.StatusCode);

        await Assert.ThrowsAsync<HubException>(() => hub.InvokeAsync("SendMessage", conversation.Id, "Hello", null, Cancel));

        Assert.Empty(await Messages(conversation.Id));
    }

    [Theory]
    [InlineData("status")]
    [InlineData("priority")]
    public async Task UnknownStatusesAndPrioritiesAreRefused(string field)
    {
        var admin = await server.SignUpAdmin();
        var conversation = await SupportConversation(await server.SignUp());

        var response = await admin.Client.PatchAsJsonAsync(
            $"conversation/{conversation.Id}/{field}",
            new Dictionary<string, int> { [field] = 99 },
            Cancel
        );

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task BannedPeopleCannotKeepWritingOnAnOpenConnection()
    {
        var customer = await server.SignUp();
        var conversation = await SupportConversation(customer);
        await using var hub = await Connect(customer);
        await hub.InvokeAsync("SendMessage", conversation.Id, "Hello", null, Cancel);
        await server.Database(db => db.Users.Where(u => u.Id == customer.Id).ExecuteUpdateAsync(set => set.SetProperty(u => u.IsBanned, true)));

        await Assert.ThrowsAnyAsync<Exception>(() => hub.InvokeAsync("SendMessage", conversation.Id, "Again", null, Cancel));

        Assert.Single(await Messages(conversation.Id));
    }

    [Theory]
    [InlineData(true, HttpStatusCode.OK)]
    [InlineData(false, HttpStatusCode.Forbidden)]
    public async Task StaffOnlyReadNotesOfSupportCalls(bool support, HttpStatusCode expected)
    {
        var admin = await server.SignUpAdmin();
        var caller = await server.SignUp();
        var conversation = support ? await SupportConversation(caller) : await PeerConversation(caller, await server.SignUp());
        var call = await server.Save(
            new CallLog { ConversationId = conversation.Id, InitiatorId = caller.Id, AiCallNotes = "Private", StartedAt = DateTime.UtcNow }
        );

        var response = await admin.Client.PostAsync($"conversation/call/{call.Id}/notes", null, Cancel);

        Assert.Equal(expected, response.StatusCode);
    }

    [Fact]
    public async Task VoiceMessagesFromIPhonesAreAccepted()
    {
        var customer = await server.SignUp();
        var conversation = await SupportConversation(customer);
        var file = new ByteArrayContent([0, 0, 0, 28, .. "ftypM4A "u8.ToArray(), .. new byte[32]]);
        file.Headers.ContentType = new MediaTypeHeaderValue("audio/mp4");
        using var form = new MultipartFormDataContent { { file, "audioFile", "voice.m4a" }, { new StringContent("3"), "duration" } };

        var response = await customer.Client.PostAsync($"conversation/{conversation.Id}/upload-voice", form, Cancel);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task TheStaffInboxHearsAboutNewConversations()
    {
        var admin = await server.SignUpAdmin();
        var customer = await server.SignUp();
        await using var hub = await Connect(admin);
        var heard = new System.Collections.Concurrent.ConcurrentQueue<Guid>();
        hub.On<JsonElement>("ConversationUpdated", update => heard.Enqueue(update.GetProperty("conversationId").GetGuid()));

        var response = await customer.Client.PostAsJsonAsync("conversation/support", new { subject = "Help" }, Cancel);
        var created = await response.Content.ReadFromJsonAsync<JsonElement>(Cancel);

        for (var i = 0; i < 50 && !heard.Contains(created.GetProperty("id").GetGuid()); i++)
            await Task.Delay(100, Cancel);
        Assert.Contains(created.GetProperty("id").GetGuid(), heard);
    }

    [Fact]
    public async Task ClosedConversationsRefuseUploadsAndCalls()
    {
        var admin = await server.SignUpAdmin();
        var customer = await server.SignUp();
        var conversation = await SupportConversation(customer);
        await using var hub = await Connect(customer);
        var closed = await admin.Client.PatchAsJsonAsync($"conversation/{conversation.Id}/status", new { status = 3 }, Cancel);
        Assert.Equal(HttpStatusCode.NoContent, closed.StatusCode);

        var file = new ByteArrayContent([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
        file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        using var fileForm = new MultipartFormDataContent { { file, "file", "test.png" } };
        var uploadFile = await customer.Client.PostAsync($"conversation/{conversation.Id}/upload-file", fileForm, Cancel);

        var voice = new ByteArrayContent([0, 0, 0, 28, .. "ftypM4A "u8.ToArray(), .. new byte[32]]);
        voice.Headers.ContentType = new MediaTypeHeaderValue("audio/mp4");
        using var voiceForm = new MultipartFormDataContent { { voice, "audioFile", "voice.m4a" }, { new StringContent("3"), "duration" } };
        var uploadVoice = await customer.Client.PostAsync($"conversation/{conversation.Id}/upload-voice", voiceForm, Cancel);

        Assert.Equal(HttpStatusCode.Conflict, uploadFile.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, uploadVoice.StatusCode);
        var callError = await Assert.ThrowsAsync<HubException>(() => hub.InvokeAsync<Guid>("InitiateCall", conversation.Id, CallType.Audio, Cancel));
        Assert.Contains("closed", callError.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task BannedPeopleCannotEditOrDeleteOnAnOpenConnection()
    {
        var customer = await server.SignUp();
        var conversation = await SupportConversation(customer);
        await using var hub = await Connect(customer);
        await hub.InvokeAsync("SendMessage", conversation.Id, "Original", null, Cancel);
        var messageId = (await Messages(conversation.Id))[0].Id;
        await server.Database(db => db.Users.Where(u => u.Id == customer.Id).ExecuteUpdateAsync(set => set.SetProperty(u => u.IsBanned, true)));

        await Assert.ThrowsAnyAsync<Exception>(() => hub.InvokeAsync("EditMessage", messageId, "Changed", Cancel));
        await Assert.ThrowsAnyAsync<Exception>(() => hub.InvokeAsync("DeleteMessage", messageId, Cancel));

        var saved = Assert.Single(await Messages(conversation.Id));
        Assert.Equal("Original", saved.Content);
        Assert.False(saved.IsDeleted);
    }
}
