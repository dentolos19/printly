import {
  ArrowLeftIcon,
  FileTextIcon,
  MessageSquareIcon,
  MessagesSquareIcon,
  PhoneIcon,
  RefreshCwIcon,
  VideoIcon,
} from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { CallInterface, IncomingCallNotification } from "#/components/call-interface";
import { CallMessage } from "#/components/chat/call-message";
import { ChatDateSeparator, ChatMessage } from "#/components/chat/chat-message";
import { ConversationPriorityBadge, ConversationStatusBadge } from "#/components/chat/conversation-badges";
import { ConversationList } from "#/components/chat/conversation-list";
import { ConversationSummaryDialog } from "#/components/chat/conversation-summary";
import { MessageInput } from "#/components/chat/message-input";
import { TypingIndicator } from "#/components/chat/typing-indicator";
import { Alert, AlertDescription } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "#/components/ui/empty";
import { Spinner } from "#/components/ui/spinner";
import type { Chat } from "#/hooks/use-chat";
import { CallType, type ConversationMessage, type ConversationSummary } from "#/lib/server/conversation";
import { cn } from "#/lib/utils";

type ConversationWorkspaceProps = {
  /** Sits beside the title of the list, such as the button that starts a conversation. */
  actions?: ReactNode;
  chat: Chat;
  /** Replaces the status and priority with controls that change them. */
  controls?: ReactNode;
  emptyMessage: string;
  title: string;
};

/** Shows the list of conversations beside the open one. Phones have room for only one of the two. */
export function ConversationWorkspace({ actions, chat, controls, emptyMessage, title }: ConversationWorkspaceProps) {
  const { conversations, currentCall, incomingCall, listOpen, loadingConversations, selectedConversation } = chat;

  return (
    <>
      <div className="flex h-full min-h-0" data-full-bleed>
        <h1 className="sr-only">{title}</h1>
        <section
          aria-label="Conversations"
          className={cn(
            "min-h-0 w-full shrink-0 flex-col border-r md:w-80 lg:w-88",
            listOpen || !selectedConversation ? "flex" : "hidden",
          )}
        >
          <header className="flex h-16 shrink-0 items-center gap-1 border-b pr-3 pl-4">
            <h2 className="min-w-0 flex-1 truncate text-xl font-bold tracking-tight">{title}</h2>
            <Button
              aria-label="Refresh"
              disabled={loadingConversations}
              onClick={chat.fetchConversations}
              size="icon"
              title="Refresh"
              variant="ghost"
            >
              <RefreshCwIcon className={cn(loadingConversations && "animate-spin")} />
            </Button>
            {actions}
          </header>
          <ConversationList
            conversations={conversations}
            emptyMessage={emptyMessage}
            loading={loadingConversations}
            onSelect={chat.openConversation}
            selectedId={chat.selectedId}
            showCustomer={chat.isStaff}
          />
        </section>

        <section
          aria-label={selectedConversation?.subject || "Conversation"}
          className={cn(
            "min-h-0 min-w-0 flex-1 flex-col",
            listOpen || !selectedConversation ? "hidden md:flex" : "flex",
          )}
        >
          {selectedConversation ? (
            <OpenConversation chat={chat} controls={controls} conversation={selectedConversation} />
          ) : (
            !loadingConversations && (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <MessageSquareIcon />
                  </EmptyMedia>
                  <EmptyTitle>No Conversation Open</EmptyTitle>
                  <EmptyDescription>
                    {conversations.length > 0 ? "Choose one from the list to read it." : emptyMessage}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )
          )}
        </section>
      </div>

      {currentCall && <CallInterface {...currentCall} onLeave={chat.leaveCall} />}
      {incomingCall && !currentCall && (
        <IncomingCallNotification
          callerName={incomingCall.initiatorName}
          callType={incomingCall.callType}
          onAnswer={() => chat.answerCall(incomingCall.callId, incomingCall.callType)}
          onDecline={() => chat.declineCall(incomingCall.callId)}
        />
      )}
    </>
  );
}

function OpenConversation({
  chat,
  controls,
  conversation,
}: Pick<ConversationWorkspaceProps, "chat" | "controls"> & { conversation: ConversationSummary }) {
  const isClosed = conversation.status === 3;
  const { activeCallId, connectionState, currentCall, currentUserId, isStaff, listOpen, messages } = chat;
  const [summaryOpen, setSummaryOpen] = useState(false);
  const isInCall = currentCall !== null;
  const isConnected = connectionState === "connected";
  const canCall = isConnected && !isInCall && !isClosed;
  const contact = isStaff ? conversation.customerName : "Printly Customer Support";

  return (
    <>
      <header className="flex min-h-16 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2 md:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Button
            aria-label={listOpen ? "Hide Conversations" : "Show Conversations"}
            className="-ml-1 shrink-0"
            onClick={() => chat.setListOpen(!listOpen)}
            size="icon"
            variant="ghost"
          >
            <ArrowLeftIcon className="md:hidden" />
            <MessagesSquareIcon className="hidden md:block" />
          </Button>
          <div className="min-w-0">
            <h2 className="truncate font-semibold">{conversation.subject || "Conversation"}</h2>
            <p className="truncate text-sm text-muted-foreground">
              {connectionState === "connecting" ? "Connecting…" : contact}
            </p>
          </div>
        </div>
        <div className="order-last flex items-center gap-2 max-lg:w-full lg:order-none">
          {controls ?? (
            <>
              <ConversationStatusBadge status={conversation.status} />
              <ConversationPriorityBadge priority={conversation.priority} />
            </>
          )}
        </div>
        <div className="flex shrink-0 items-center">
          <Button
            aria-label="AI Summary"
            disabled={messages.length === 0}
            onClick={() => setSummaryOpen(true)}
            size="icon"
            title="AI Summary"
            variant="ghost"
          >
            <FileTextIcon />
          </Button>
          <Button
            aria-label="Start Voice Call"
            disabled={!canCall}
            onClick={() => chat.startCall(CallType.Audio)}
            size="icon"
            title="Start Voice Call"
            variant="ghost"
          >
            <PhoneIcon />
          </Button>
          <Button
            aria-label="Start Video Call"
            disabled={!canCall}
            onClick={() => chat.startCall(CallType.Video)}
            size="icon"
            title="Start Video Call"
            variant="ghost"
          >
            <VideoIcon />
          </Button>
        </div>
      </header>

      <MessageHistory
        conversationId={conversation.id}
        currentUserId={currentUserId}
        emptyMessage={isStaff ? "The customer has not written anything yet." : "Write the first message below."}
        loading={chat.loadingMessages}
        messages={messages}
        renderMessage={(message, startsRun) =>
          message.isCallMessage && message.callLogId ? (
            <CallMessage
              callDurationSeconds={message.callDurationSeconds}
              callInitiatorName={message.callInitiatorName}
              callLogId={message.callLogId}
              callStatus={message.callStatus}
              callType={message.callType}
              canJoinCall={!isInCall && activeCallId === message.callLogId}
              createdAt={message.createdAt}
              isCurrentUser={message.senderId === currentUserId}
              isInCall={currentCall?.callId === message.callLogId}
              isRinging={!isInCall && activeCallId === message.callLogId && message.senderId !== currentUserId}
              key={message.id}
              onDeclineCall={() => chat.declineCall(message.callLogId!)}
              onJoinCall={() => chat.joinCall(message.callLogId!)}
              senderName={message.senderName}
            />
          ) : (
            <ChatMessage
              isCurrentUser={message.senderId === currentUserId}
              key={message.id}
              message={message}
              onDelete={() => chat.deleteMessage(message.id)}
              onEdit={(content) => chat.editMessage(message.id, content)}
              onReply={() =>
                chat.setReplyTo({ content: message.content, messageId: message.id, senderName: message.senderName })
              }
              startsRun={startsRun}
            />
          )
        }
      />

      <div className="mx-auto flex w-full max-w-3xl shrink-0 flex-col gap-1 px-3 pb-3 md:px-6 md:pb-4">
        <TypingIndicator users={chat.typingUsers} />
        {(connectionState === "disconnected" || connectionState === "error") && (
          <Alert className="mb-1">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              You are not connected, so messages cannot be sent.
              <Button onClick={chat.startConnection} size="sm" variant="outline">
                Reconnect
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {isClosed ? (
          <p className="rounded-xl bg-muted px-4 py-3 text-center text-sm text-muted-foreground">
            {isStaff
              ? "This conversation is closed. Change its status to write again."
              : "Support closed this conversation. Start a new one if you need more help."}
          </p>
        ) : (
          <MessageInput
            disabled={!isConnected || chat.isUploading}
            key={conversation.id}
            onCancelReply={() => chat.setReplyTo(null)}
            onSend={chat.sendMessage}
            onSendFile={chat.sendFile}
            onSendVoice={chat.sendVoice}
            onTypingStart={chat.startTyping}
            onTypingStop={chat.stopTyping}
            replyTo={chat.replyTo}
          />
        )}
      </div>

      <ConversationSummaryDialog
        conversationId={conversation.id}
        isOpen={summaryOpen}
        onClose={() => setSummaryOpen(false)}
      />
    </>
  );
}

function MessageHistory({
  conversationId,
  currentUserId,
  emptyMessage,
  loading,
  messages,
  renderMessage,
}: {
  conversationId: string;
  currentUserId: string | null;
  emptyMessage: string;
  loading: boolean;
  messages: ConversationMessage[];
  renderMessage: (message: ConversationMessage, startsRun: boolean) => ReactNode;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const isAtEndRef = useRef(true);
  const lastMessage = messages.at(-1);
  const isOwn = lastMessage?.senderId === currentUserId;

  const days = useMemo(() => {
    const groups: { date: string; messages: ConversationMessage[] }[] = [];
    for (const message of messages) {
      const last = groups.at(-1);
      if (last && new Date(last.date).toDateString() === new Date(message.createdAt).toDateString())
        last.messages.push(message);
      else groups.push({ date: message.createdAt, messages: [message] });
    }
    return groups;
  }, [messages]);

  useEffect(() => {
    isAtEndRef.current = true;
  }, [conversationId]);

  // Follows new messages, unless the reader scrolled up to an older one
  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (element && (isAtEndRef.current || isOwn)) element.scrollTop = element.scrollHeight;
  }, [conversationId, isOwn, lastMessage?.id, loading]);

  // Stays at the latest message when a phone opens the history, an image loads, or the message box grows
  useEffect(() => {
    const element = scrollRef.current;
    if (!element?.firstElementChild) return;
    const observer = new ResizeObserver(() => {
      if (isAtEndRef.current) element.scrollTop = element.scrollHeight;
    });
    observer.observe(element);
    observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      aria-label="Messages"
      className="min-h-0 flex-1 overflow-y-auto outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
      onScroll={({ currentTarget: { clientHeight, scrollHeight, scrollTop } }) => {
        isAtEndRef.current = scrollHeight - scrollTop - clientHeight < 80;
      }}
      ref={scrollRef}
      role="log"
      tabIndex={0}
    >
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-3 pt-2 pb-4 md:px-6">
        {loading ? (
          <div aria-label="Loading messages" className="m-auto text-muted-foreground" role="status">
            <Spinner className="size-6" />
          </div>
        ) : messages.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No Messages Yet</EmptyTitle>
              <EmptyDescription>{emptyMessage}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          days.map((day) => (
            <div className="flex flex-col" key={day.date}>
              <ChatDateSeparator date={day.date} />
              {day.messages.map((message, index) => {
                const previous = day.messages[index - 1];
                return renderMessage(
                  message,
                  !previous || previous.senderId !== message.senderId || !!previous.isCallMessage,
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
