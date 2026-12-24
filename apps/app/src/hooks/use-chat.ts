import { type HubConnection, HubConnectionState } from "@microsoft/signalr";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import type { ReplyInfo } from "#/components/chat/message-input";
import { useAuth } from "#/lib/providers/auth";
import { useServer } from "#/lib/providers/server";
import {
  CallStatus,
  CallType,
  type ConversationMessage,
  type ConversationPriority,
  type ConversationStatus,
  type ConversationSummary,
  type IncomingCallData,
} from "#/lib/server/conversation";
import { createHubConnection } from "#/lib/server/hub";

type TypingUser = {
  userId: string;
  userName: string;
  isAdmin: boolean;
};

type CurrentCall = {
  callId: string;
  token: string;
  isCaller: boolean;
  callType: CallType;
};

const DELETED_MESSAGE = "This message was deleted";

/** A message shows up as soon as it is sent. The one the server sends back then takes its place. */
const isOptimistic = (id: string) => id.startsWith("optimistic-");

function isSameMessage(optimistic: ConversationMessage, received: ConversationMessage) {
  if (!isOptimistic(optimistic.id) || optimistic.senderId !== received.senderId) return false;
  // The server may word a file's message differently, but its name stays the same
  const isSameFile = optimistic.fileName != null && optimistic.fileName === received.fileName;
  return isSameFile || optimistic.content === received.content;
}

function toPreview(message: ConversationMessage) {
  const { id, content, senderId, senderName, isRead, isDeleted, isEdited, createdAt } = message;
  return { id, content, senderId, senderName, isRead, isDeleted, isEdited, createdAt };
}

/** Runs the support chat, for a customer's own conversations or, for staff, everyone's. */
export function useChat({
  isStaff = false,
  linkedConversationId,
}: {
  isStaff?: boolean;
  linkedConversationId?: string;
}) {
  const { claims, tokens } = useAuth();
  const { api } = useServer();
  const accessToken = tokens?.accessToken;
  const currentUserId = claims?.id ?? null;

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(linkedConversationId ?? null);
  const [replyTo, setReplyTo] = useState<ReplyInfo | null>(null);
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const [connectionState, setConnectionState] = useState<"disconnected" | "connecting" | "connected" | "error">(
    "disconnected",
  );
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [listOpen, setListOpen] = useState(true);
  const [currentCall, setCurrentCall] = useState<CurrentCall | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCallData | null>(null);
  const [activeCallId, setActiveCallId] = useState<string | null>(null);

  // The connection's handlers read these, because reconnecting would interrupt the call
  const callIdsRef = useRef<(string | null | undefined)[]>([]);
  useEffect(() => {
    callIdsRef.current = [activeCallId, currentCall?.callId, incomingCall?.callId];
  }, [activeCallId, currentCall?.callId, incomingCall?.callId]);

  const connectionRef = useRef<HubConnection | null>(null);
  const selectedIdRef = useRef(selectedId);
  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const updateConversation = useCallback((id: string, changes: Partial<ConversationSummary>) => {
    setConversations((prev) =>
      prev.map((conversation) => (conversation.id === id ? { ...conversation, ...changes } : conversation)),
    );
  }, []);

  const updateMessages = useCallback(
    (matches: (message: ConversationMessage) => boolean, changes: Partial<ConversationMessage>) => {
      setMessages((prev) => prev.map((message) => (matches(message) ? { ...message, ...changes } : message)));
    },
    [],
  );

  const removeMessage = useCallback((id: string) => {
    setMessages((prev) => prev.filter((message) => message.id !== id));
  }, []);

  /** Opens a conversation. Small screens have room for only the list or the messages, so the list closes. */
  const openConversation = useCallback((id: string) => {
    setSelectedId(id);
    if (window.innerWidth < 768) setListOpen(false);
  }, []);

  useEffect(() => {
    if (linkedConversationId) openConversation(linkedConversationId);
  }, [linkedConversationId, openConversation]);

  const addConversation = useCallback(
    (conversation: ConversationSummary) => {
      setConversations((prev) => [conversation, ...prev]);
      openConversation(conversation.id);
    },
    [openConversation],
  );

  const fetchConversations = useCallback(async () => {
    if (!accessToken) return;
    setLoadingConversations(true);
    try {
      const data = await api.conversation.getConversations({ includeAllForStaff: isStaff || undefined });
      setConversations(data);
      if (!selectedIdRef.current && data.length > 0) setSelectedId(data[0].id);
    } catch (error) {
      console.error("[Chat] Failed to fetch conversations:", error);
    } finally {
      setLoadingConversations(false);
    }
  }, [accessToken, api.conversation, isStaff]);

  const fetchMessages = useCallback(
    async (conversationId: string) => {
      setLoadingMessages(true);
      try {
        const data = await api.conversation.getMessages(conversationId);
        // A slow answer must not replace the messages of a conversation opened since
        if (selectedIdRef.current === conversationId) setMessages(data);
      } catch (error) {
        console.error("[Chat] Failed to fetch messages:", error);
      } finally {
        setLoadingMessages(false);
      }
    },
    [api.conversation],
  );

  const markConversationRead = useCallback(
    async (conversationId: string) => {
      try {
        if (connectionRef.current?.state === HubConnectionState.Connected) {
          await connectionRef.current.invoke("MarkConversationRead", conversationId);
        } else {
          await api.conversation.markRead(conversationId);
        }
        updateConversation(conversationId, { unreadCount: 0 });
      } catch (error) {
        console.error("[Chat] Failed to mark the conversation as read:", error);
      }
    },
    [api.conversation, updateConversation],
  );

  const startConnection = useCallback(async () => {
    if (!accessToken) return;

    if (connectionRef.current) {
      try {
        await connectionRef.current.stop();
      } catch (error) {
        console.error("[Chat] Failed to stop the connection:", error);
      }
      connectionRef.current = null;
    }

    setConnectionState("connecting");

    try {
      const connection = createHubConnection(accessToken);

      const joinSelected = async () => {
        if (!selectedIdRef.current) return;
        try {
          await connection.invoke("JoinConversation", selectedIdRef.current, isStaff);
        } catch (error) {
          console.error("[Chat] Failed to join the conversation:", error);
        }
      };

      connection.onclose(() => setConnectionState("disconnected"));
      connection.onreconnecting(() => setConnectionState("connecting"));
      connection.onreconnected(async () => {
        setConnectionState("connected");
        await joinSelected();
      });

      connection.on("ConversationMessageReceived", (message: ConversationMessage) => {
        const isOpen = message.conversationId === selectedIdRef.current;
        if (isOpen) {
          setMessages((prev) => {
            const others = prev.filter((existing) => !isSameMessage(existing, message));
            return others.some((existing) => existing.id === message.id) ? others : [...others, message];
          });
          if (message.senderId !== currentUserId) void markConversationRead(message.conversationId);
        }
        setConversations((prev) =>
          prev.map((conversation) =>
            conversation.id === message.conversationId
              ? {
                  ...conversation,
                  lastMessage: toPreview(message),
                  lastMessageAt: message.createdAt,
                  unreadCount: isOpen ? 0 : conversation.unreadCount + 1,
                }
              : conversation,
          ),
        );
      });

      connection.on(
        "ConversationMessageEdited",
        ({ id, content, isEdited, editedAt }: { id: string; content: string; isEdited: boolean; editedAt: string }) =>
          updateMessages((message) => message.id === id, { content, isEdited, editedAt }),
      );

      connection.on(
        "ConversationMessageDeleted",
        ({ id, isDeleted, deletedAt }: { id: string; isDeleted: boolean; deletedAt: string }) =>
          updateMessages((message) => message.id === id, { content: DELETED_MESSAGE, isDeleted, deletedAt }),
      );

      connection.on("ConversationMessagesRead", ({ messageIds, readAt }: { messageIds: string[]; readAt: string }) =>
        updateMessages((message) => messageIds.includes(message.id), { isRead: true, readAt }),
      );

      connection.on("UserStartedTyping", ({ conversationId, ...user }: TypingUser & { conversationId: string }) => {
        if (conversationId !== selectedIdRef.current || user.userId === currentUserId) return;
        setTypingUsers((prev) => (prev.some(({ userId }) => userId === user.userId) ? prev : [...prev, user]));
      });

      connection.on("UserStoppedTyping", (indicator: { conversationId: string; userId: string }) => {
        if (indicator.conversationId !== selectedIdRef.current) return;
        setTypingUsers((prev) => prev.filter(({ userId }) => userId !== indicator.userId));
      });

      // A customer started a conversation, or wrote in one that is not open here
      if (isStaff) connection.on("ConversationUpdated", () => void fetchConversations());

      connection.on(
        "ConversationPriorityUpdated",
        ({ conversationId, priority }: { conversationId: string; priority: ConversationPriority }) =>
          updateConversation(conversationId, { priority }),
      );

      connection.on(
        "ConversationStatusUpdated",
        ({ conversationId, status }: { conversationId: string; status: ConversationStatus }) =>
          updateConversation(conversationId, { status }),
      );

      connection.on("IncomingCall", (call: IncomingCallData) => {
        setActiveCallId(call.callId);
        // Whoever starts a call has joined it already
        if (call.initiatorId !== currentUserId) setIncomingCall(call);
      });

      connection.on("UserJoinedCall", ({ callId }: { callId: string }) =>
        updateMessages((message) => message.callLogId === callId && message.callStatus === CallStatus.Ringing, {
          callStatus: CallStatus.Ongoing,
        }),
      );

      // Handled by the call itself. SignalR warns about messages without a handler.
      connection.on("UserLeftCall", () => {});

      const closeCall = (callId: string, changes: Partial<ConversationMessage>) => {
        if (callIdsRef.current.includes(callId)) {
          setCurrentCall(null);
          setIncomingCall(null);
          setActiveCallId(null);
        }
        updateMessages((message) => message.callLogId === callId, changes);
      };

      connection.on("CallEnded", (call: { callId: string; duration: number | null; status: CallStatus }) =>
        closeCall(call.callId, { callDurationSeconds: call.duration, callStatus: call.status }),
      );

      connection.on("CallDeclined", (call: { callId: string; status: CallStatus }) =>
        closeCall(call.callId, { callStatus: call.status }),
      );

      await connection.start();
      connectionRef.current = connection;
      setConnectionState("connected");
      await joinSelected();
    } catch (error) {
      console.error("[Chat] Failed to connect:", error);
      setConnectionState("error");
    }
  }, [
    accessToken,
    currentUserId,
    fetchConversations,
    isStaff,
    markConversationRead,
    updateConversation,
    updateMessages,
  ]);

  useEffect(() => {
    void fetchConversations();
    void startConnection();
    return () => {
      void connectionRef.current?.stop();
    };
  }, [fetchConversations, startConnection]);

  useEffect(() => {
    if (!selectedId || !accessToken) return;

    void fetchMessages(selectedId);
    setTypingUsers([]);
    setReplyTo(null);

    const connection = connectionRef.current;
    if (connection?.state === HubConnectionState.Connected) {
      connection
        .invoke("JoinConversation", selectedId, isStaff)
        .then(() => markConversationRead(selectedId))
        .catch((error) => console.error("[Chat] Failed to join the conversation:", error));
    }

    return () => {
      if (connectionRef.current?.state === HubConnectionState.Connected) {
        connectionRef.current.invoke("LeaveConversation", selectedId).catch(() => {});
      }
    };
  }, [accessToken, fetchMessages, isStaff, markConversationRead, selectedId]);

  function addOptimisticMessage(
    conversationId: string,
    senderId: string,
    content: string,
    replyToMessageId?: string,
    file?: File,
  ) {
    const original = messages.find((message) => message.id === replyToMessageId);
    const message: ConversationMessage = {
      id: `optimistic-${Date.now()}`,
      conversationId,
      participantId: "",
      senderId,
      senderName: claims?.email || "You",
      content,
      isRead: false,
      isEdited: false,
      isDeleted: false,
      createdAt: new Date().toISOString(),
      replyToMessageId,
      replyToContent: original?.content,
      replyToSenderName: original?.senderName,
      ...(file && {
        fileUrl: URL.createObjectURL(file),
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
      }),
    };
    setMessages((prev) => [...prev, message]);
    return message;
  }

  async function trackUpload<T>(upload: Promise<T>) {
    setIsUploading(true);
    try {
      return await upload;
    } finally {
      setIsUploading(false);
    }
  }

  async function sendMessage(content: string, replyToMessageId?: string) {
    const connection = connectionRef.current;
    if (!selectedId || !connection || !currentUserId) return;
    if (connectionState !== "connected") {
      toast.error("You are not connected. Reconnect, then send the message again.");
      return;
    }

    const message = addOptimisticMessage(selectedId, currentUserId, content, replyToMessageId);
    updateConversation(selectedId, { lastMessage: toPreview(message), lastMessageAt: message.createdAt });

    try {
      await connection.invoke("SendMessage", selectedId, content, replyToMessageId || null);
    } catch (error) {
      console.error("[Chat] Failed to send the message:", error);
      removeMessage(message.id);
      toast.error("The message could not be sent. Try again.");
    }
  }

  async function sendFile(file: File, content: string, replyToMessageId?: string) {
    const connection = connectionRef.current;
    if (!selectedId || !connection || !currentUserId) return;

    const message = addOptimisticMessage(selectedId, currentUserId, content || file.name, replyToMessageId, file);
    let failure = "The file could not be uploaded.";
    try {
      const uploaded = await trackUpload(api.conversation.uploadFile(selectedId, file));
      failure = "The file could not be sent.";
      await connection.invoke(
        "SendMessageWithFile",
        selectedId,
        content,
        uploaded.assetId,
        uploaded.fileUrl,
        uploaded.fileName,
        uploaded.fileType,
        uploaded.fileSize,
        replyToMessageId || null,
      );
    } catch (error) {
      console.error("[Chat] Failed to send the file:", error);
      removeMessage(message.id);
      toast.error(failure);
    }
  }

  async function sendVoice(audio: Blob, duration: number, replyToMessageId?: string) {
    const connection = connectionRef.current;
    if (!selectedId || !connection) return;

    let failure = "The voice message could not be uploaded.";
    try {
      const uploaded = await trackUpload(api.conversation.uploadVoice(selectedId, audio, duration));
      failure = "The voice message could not be sent.";
      await connection.invoke(
        "SendVoiceMessage",
        selectedId,
        uploaded.assetId,
        uploaded.voiceUrl,
        uploaded.duration,
        replyToMessageId || null,
      );
    } catch (error) {
      console.error("[Chat] Failed to send the voice message:", error);
      toast.error(failure);
    }
  }

  /** Shows a change to a message at once, and undoes it when the server refuses. */
  async function changeMessage(
    messageId: string,
    changes: Partial<ConversationMessage>,
    failure: string,
    request: (connection: HubConnection) => Promise<void>,
  ) {
    // The server does not know a message by its optimistic ID
    if (!connectionRef.current || isOptimistic(messageId)) return;

    const original = messages.find((message) => message.id === messageId);
    updateMessages((message) => message.id === messageId, changes);
    try {
      await request(connectionRef.current);
    } catch (error) {
      console.error("[Chat] Failed to change the message:", error);
      toast.error(failure);
      if (original) updateMessages((message) => message.id === messageId, original);
    }
  }

  const editMessage = (messageId: string, content: string) =>
    changeMessage(
      messageId,
      { content, isEdited: true, editedAt: new Date().toISOString() },
      "The message could not be changed.",
      (connection) => connection.invoke("EditMessage", messageId, content),
    );

  const deleteMessage = (messageId: string) =>
    changeMessage(
      messageId,
      { content: DELETED_MESSAGE, isDeleted: true, deletedAt: new Date().toISOString() },
      "The message could not be deleted.",
      (connection) => connection.invoke("DeleteMessage", messageId),
    );

  function startTyping() {
    if (selectedId) connectionRef.current?.invoke("StartTyping", selectedId).catch(() => {});
  }

  function stopTyping() {
    if (selectedId) connectionRef.current?.invoke("StopTyping", selectedId).catch(() => {});
  }

  async function startCall(callType: CallType) {
    if (!selectedId || !connectionRef.current) return;

    try {
      const callId = await connectionRef.current.invoke<string>("InitiateCall", selectedId, callType);
      setActiveCallId(callId);
      const { token } = await api.conversation.getCallToken(callId);
      setCurrentCall({ callId, callType, isCaller: true, token });
    } catch (error) {
      console.error("[Chat] Failed to start the call:", error);
      toast.error("The call could not start. Try again.");
    }
  }

  async function answerCall(callId: string, callType: CallType) {
    if (!connectionRef.current) return;

    try {
      await connectionRef.current.invoke("AnswerCall", callId);
      const { token } = await api.conversation.getCallToken(callId);
      setCurrentCall({ callId, callType, isCaller: false, token });
      setIncomingCall(null);
    } catch (error) {
      console.error("[Chat] Failed to join the call:", error);
      toast.error("You could not join the call. Try again.");
    }
  }

  /** Joins a call from its message, which may be older than what the page knows about the call. */
  async function joinCall(callId: string) {
    try {
      const { status, type } = await api.conversation.getCall(callId);
      if (status !== CallStatus.Ringing && status !== CallStatus.Ongoing) {
        toast.error("This call has ended.");
        return;
      }
      await answerCall(callId, type);
    } catch (error) {
      console.error("[Chat] Failed to find the call:", error);
      toast.error("You could not join the call. Try again.");
    }
  }

  async function declineCall(callId: string) {
    if (!connectionRef.current) return;

    try {
      await connectionRef.current.invoke("DeclineCall", callId);
      setIncomingCall(null);
      setActiveCallId(null);
    } catch (error) {
      console.error("[Chat] Failed to decline the call:", error);
    }
  }

  async function leaveCall() {
    if (!connectionRef.current || !currentCall) return;

    try {
      await connectionRef.current.invoke("EndCall", currentCall.callId);
    } catch (error) {
      console.error("[Chat] Failed to leave the call:", error);
    } finally {
      setCurrentCall(null);
      setActiveCallId(null);
    }
  }

  return {
    activeCallId,
    connectionState,
    conversations,
    currentCall,
    currentUserId,
    incomingCall,
    isStaff,
    isUploading,
    listOpen,
    loadingConversations,
    loadingMessages,
    messages,
    replyTo,
    selectedConversation: conversations.find(({ id }) => id === selectedId),
    selectedId,
    typingUsers,
    addConversation,
    answerCall,
    declineCall,
    deleteMessage,
    editMessage,
    fetchConversations,
    joinCall,
    leaveCall,
    openConversation,
    sendFile,
    sendMessage,
    sendVoice,
    setListOpen,
    setReplyTo,
    startCall,
    startConnection,
    startTyping,
    stopTyping,
    updateConversation,
  };
}

export type Chat = ReturnType<typeof useChat>;
