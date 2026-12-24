import * as signalR from "@microsoft/signalr";
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { CallInterface, IncomingCallNotification } from "#/components/call-interface";
import {
  ConversationPriorityLabels,
  ConversationStatusLabels,
  ConversationSummary as ConversationSummaryDialog,
  ConversationWorkspace,
  type ReplyInfo,
} from "#/components/chat";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { useAuth } from "#/lib/providers/auth";
import { conversationSearch } from "#/lib/search";
import type {
  ConversationMessage,
  ConversationPriority,
  ConversationStatus,
  ConversationSummary,
} from "#/lib/server/conversation";
import { type CallTokenResponse, CallType, type IncomingCallData } from "#/lib/server/conversation";
import { API_URL } from "#/lib/server/request";

const HUB_URL = `${API_URL}/hubs/conversation`;

interface TypingUser {
  userId: string;
  userName: string;
  isAdmin: boolean;
}

export const Route = createFileRoute("/admin/chat")({
  validateSearch: conversationSearch,
  component: AdminChatPage,
});

function AdminChatPage() {
  const auth = useAuth();
  const { conversation: linkedConversationId } = Route.useSearch();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(linkedConversationId ?? null);
  const [replyTo, setReplyTo] = useState<ReplyInfo | null>(null);
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const [connectionState, setConnectionState] = useState<"disconnected" | "connecting" | "connected" | "error">(
    "disconnected",
  );
  const [isLoadingConversations, setIsLoadingConversations] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [listOpen, setListOpen] = useState(true);

  /** Opens a conversation. Small screens have room for only the list or the messages, so the list closes. */
  const openConversation = useCallback((id: string) => {
    setSelectedConversationId(id);
    if (window.innerWidth < 768) setListOpen(false);
  }, []);
  const [summaryOpen, setSummaryOpen] = useState(false);

  // Call state
  const [isInCall, setIsInCall] = useState(false);
  const [currentCall, setCurrentCall] = useState<{
    callId: string;
    token: string;
    isCaller: boolean;
    callType: CallType;
  } | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCallData | null>(null);
  const [activeCallId, setActiveCallId] = useState<string | null>(null);

  // The connection's handlers read these, because reconnecting would interrupt the call
  const callIdsRef = useRef<{ active: string | null; current?: string; incoming?: string }>({ active: null });
  useEffect(() => {
    callIdsRef.current = { active: activeCallId, current: currentCall?.callId, incoming: incomingCall?.callId };
  }, [activeCallId, currentCall?.callId, incomingCall?.callId]);

  const connectionRef = useRef<signalR.HubConnection | null>(null);
  const selectedConversationRef = useRef<string | null>(linkedConversationId ?? null);
  const currentUserId = auth.claims?.id ?? null;

  useEffect(() => {
    if (linkedConversationId) openConversation(linkedConversationId);
  }, [linkedConversationId, openConversation]);

  useEffect(() => {
    selectedConversationRef.current = selectedConversationId;
  }, [selectedConversationId]);

  const authorizedFetch = useCallback(
    async (endpoint: string, init?: RequestInit) => {
      if (!auth.tokens?.accessToken) throw new Error("Missing access token");
      const headers: HeadersInit = {
        ...init?.headers,
        Authorization: `Bearer ${auth.tokens.accessToken}`,
      };
      return fetch(endpoint, { ...init, headers });
    },
    [auth.tokens?.accessToken],
  );

  const fetchConversations = useCallback(async () => {
    if (!auth.tokens?.accessToken) return;
    setIsLoadingConversations(true);
    try {
      const response = await authorizedFetch(`${API_URL}/conversation?includeAllForStaff=true`);
      if (response.ok) {
        const data = (await response.json()) as ConversationSummary[];
        setConversations(data);
        if (!selectedConversationRef.current && data.length > 0) {
          setSelectedConversationId(data[0].id);
        }
      }
    } catch (error) {
      console.error("[Admin Chat] Failed to fetch conversations", error);
    } finally {
      setIsLoadingConversations(false);
    }
  }, [authorizedFetch, auth.tokens?.accessToken]);

  const fetchMessages = useCallback(
    async (conversationId: string) => {
      if (!auth.tokens?.accessToken) return;
      setIsLoadingMessages(true);
      try {
        const response = await authorizedFetch(`${API_URL}/conversation/${conversationId}/messages?take=200`);
        if (response.ok) {
          const data = (await response.json()) as ConversationMessage[];
          // A slow answer must not replace the messages of a conversation opened since
          if (selectedConversationRef.current === conversationId) setMessages(data);
        }
      } catch (error) {
        console.error("[Admin Chat] Failed to fetch messages", error);
      } finally {
        setIsLoadingMessages(false);
      }
    },
    [authorizedFetch, auth.tokens?.accessToken],
  );

  const markConversationRead = useCallback(
    async (conversationId: string) => {
      if (!auth.tokens?.accessToken) return;
      try {
        if (connectionRef.current?.state === signalR.HubConnectionState.Connected) {
          await connectionRef.current.invoke("MarkConversationRead", conversationId);
        } else {
          await authorizedFetch(`${API_URL}/conversation/${conversationId}/read`, { method: "POST" });
        }
        setConversations((prev) =>
          prev.map((conv) => (conv.id === conversationId ? { ...conv, unreadCount: 0 } : conv)),
        );
      } catch (error) {
        console.error("[Admin Chat] Failed to mark read", error);
      }
    },
    [authorizedFetch, auth.tokens?.accessToken],
  );

  const updateConversationStatus = useCallback(
    async (conversationId: string, status: ConversationStatus) => {
      try {
        const response = await authorizedFetch(`${API_URL}/conversation/${conversationId}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
        if (response.ok) {
          setConversations((prev) => prev.map((c) => (c.id === conversationId ? { ...c, status } : c)));
        } else {
          toast.error("The status could not be changed.");
        }
      } catch (error) {
        console.error("[Admin Chat] Failed to update status", error);
        toast.error("The status could not be changed.");
      }
    },
    [authorizedFetch],
  );

  const updateConversationPriority = useCallback(
    async (conversationId: string, priority: ConversationPriority) => {
      try {
        const response = await authorizedFetch(`${API_URL}/conversation/${conversationId}/priority`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ priority }),
        });
        if (response.ok) {
          setConversations((prev) => prev.map((c) => (c.id === conversationId ? { ...c, priority } : c)));
        } else {
          toast.error("The priority could not be changed.");
        }
      } catch (error) {
        console.error("[Admin Chat] Failed to update priority", error);
        toast.error("The priority could not be changed.");
      }
    },
    [authorizedFetch],
  );

  const uploadFile = useCallback(
    async (
      conversationId: string,
      file: File,
    ): Promise<{ assetId: string; fileUrl: string; fileName: string; fileType: string; fileSize: number } | null> => {
      setIsUploading(true);
      try {
        const formData = new FormData();
        formData.append("file", file);
        const response = await authorizedFetch(`${API_URL}/conversation/${conversationId}/upload-file`, {
          method: "POST",
          body: formData,
        });
        if (response.ok) {
          return await response.json();
        }
        console.error("[Admin Chat] File upload failed:", await response.text());
        return null;
      } catch (error) {
        console.error("[Admin Chat] Failed to upload file", error);
        return null;
      } finally {
        setIsUploading(false);
      }
    },
    [authorizedFetch],
  );

  const uploadVoice = useCallback(
    async (
      conversationId: string,
      blob: Blob,
      duration: number,
    ): Promise<{ assetId: string; voiceUrl: string; duration: number } | null> => {
      setIsUploading(true);
      try {
        const formData = new FormData();
        formData.append("audioFile", blob, "voice-message.webm");
        formData.append("duration", duration.toString());
        const response = await authorizedFetch(`${API_URL}/conversation/${conversationId}/upload-voice`, {
          method: "POST",
          body: formData,
        });
        if (response.ok) {
          return await response.json();
        }
        console.error("[Admin Chat] Voice upload failed:", await response.text());
        return null;
      } catch (error) {
        console.error("[Admin Chat] Failed to upload voice", error);
        return null;
      } finally {
        setIsUploading(false);
      }
    },
    [authorizedFetch],
  );

  const startConnection = useCallback(async () => {
    if (!auth.tokens?.accessToken) return;

    if (connectionRef.current) {
      try {
        await connectionRef.current.stop();
      } catch (error) {
        console.error("[Admin Chat] Failed to stop connection:", error);
      }
      connectionRef.current = null;
    }

    setConnectionState("connecting");

    try {
      const connection = new signalR.HubConnectionBuilder()
        .withUrl(HUB_URL, {
          accessTokenFactory: () => auth.tokens?.accessToken ?? "",
          transport:
            signalR.HttpTransportType.WebSockets |
            signalR.HttpTransportType.ServerSentEvents |
            signalR.HttpTransportType.LongPolling,
        })
        .withAutomaticReconnect()
        .configureLogging(signalR.LogLevel.Warning)
        .build();

      connection.onclose(() => setConnectionState("disconnected"));
      connection.onreconnecting(() => setConnectionState("connecting"));
      connection.onreconnected(async () => {
        setConnectionState("connected");
        const conversationId = selectedConversationRef.current;
        if (conversationId) {
          try {
            await connection.invoke("JoinConversation", conversationId, true);
          } catch (error) {
            console.error("[Admin Chat] Failed to rejoin conversation:", error);
          }
        }
      });

      connection.on("ConversationMessageReceived", (message: ConversationMessage) => {
        if (message.conversationId === selectedConversationRef.current) {
          setMessages((prev) => {
            // Remove any optimistic messages and add the real one
            const withoutOptimistic = prev.filter((m) => {
              // Only check optimistic messages from the same sender
              if (!m.id.startsWith("optimistic-") || m.senderId !== message.senderId) {
                return true;
              }

              // Match text messages by content
              const contentMatch = m.content === message.content;

              // Match file messages by filename (content might differ between optimistic and real)
              const fileMatch =
                m.id.startsWith("optimistic-file-") &&
                m.fileName != null &&
                message.fileName != null &&
                m.fileName === message.fileName;

              // Match voice messages by the optimistic prefix
              const voiceMatch = m.id.startsWith("optimistic-voice-") && message.voiceMessageUrl != null;

              return !(contentMatch || fileMatch || voiceMatch);
            });
            // Check if message already exists (avoid duplicates)
            if (withoutOptimistic.some((existing) => existing.id === message.id)) {
              return withoutOptimistic;
            }
            return [...withoutOptimistic, message];
          });
          if (message.senderId !== currentUserId) {
            markConversationRead(message.conversationId);
          }
        }
        setConversations((prev) =>
          prev.map((c) =>
            c.id === message.conversationId
              ? {
                  ...c,
                  lastMessage: {
                    id: message.id,
                    content: message.content,
                    senderId: message.senderId,
                    senderName: message.senderName,
                    isRead: message.isRead,
                    isDeleted: message.isDeleted,
                    isEdited: message.isEdited,
                    createdAt: message.createdAt,
                  },
                  lastMessageAt: message.createdAt,
                  unreadCount: message.conversationId === selectedConversationRef.current ? 0 : c.unreadCount + 1,
                }
              : c,
          ),
        );
      });

      connection.on(
        "ConversationMessageEdited",
        (data: { id: string; conversationId: string; content: string; isEdited: boolean; editedAt: string }) => {
          if (data.conversationId === selectedConversationRef.current) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === data.id
                  ? { ...m, content: data.content, isEdited: data.isEdited, editedAt: data.editedAt }
                  : m,
              ),
            );
          }
        },
      );

      connection.on(
        "ConversationMessageDeleted",
        (data: { id: string; conversationId: string; isDeleted: boolean; deletedAt: string }) => {
          if (data.conversationId === selectedConversationRef.current) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === data.id
                  ? { ...m, content: "This message was deleted", isDeleted: data.isDeleted, deletedAt: data.deletedAt }
                  : m,
              ),
            );
          }
        },
      );

      connection.on(
        "ConversationMessagesRead",
        (data: { conversationId: string; readerId: string; messageIds: string[]; readAt: string }) => {
          if (data.conversationId === selectedConversationRef.current) {
            setMessages((prev) =>
              prev.map((m) => (data.messageIds.includes(m.id) ? { ...m, isRead: true, readAt: data.readAt } : m)),
            );
          }
        },
      );

      connection.on("UserStartedTyping", (indicator: TypingUser & { conversationId: string }) => {
        if (indicator.conversationId === selectedConversationRef.current && indicator.userId !== currentUserId) {
          setTypingUsers((prev) => {
            if (prev.some((u) => u.userId === indicator.userId)) return prev;
            return [...prev, { userId: indicator.userId, userName: indicator.userName, isAdmin: indicator.isAdmin }];
          });
        }
      });

      connection.on("UserStoppedTyping", (indicator: { conversationId: string; userId: string }) => {
        if (indicator.conversationId === selectedConversationRef.current) {
          setTypingUsers((prev) => prev.filter((u) => u.userId !== indicator.userId));
        }
      });

      // Handle conversation status updates from other admins
      // A customer started a conversation, or wrote in one that is not open here
      connection.on("ConversationUpdated", () => void fetchConversations());

      connection.on(
        "ConversationPriorityUpdated",
        (data: { conversationId: string; priority: ConversationPriority }) => {
          setConversations((prev) =>
            prev.map((c) => (c.id === data.conversationId ? { ...c, priority: data.priority } : c)),
          );
        },
      );

      connection.on(
        "ConversationStatusUpdated",
        (data: {
          conversationId: string;
          status: number;
          updatedByUserId: string;
          updatedByUserName: string;
          updatedAt: string;
        }) => {
          setConversations((prev) =>
            prev.map((c) => (c.id === data.conversationId ? { ...c, status: data.status as 0 | 1 | 2 | 3 } : c)),
          );
        },
      );

      // Call event handlers
      connection.on("IncomingCall", (data: IncomingCallData) => {
        setActiveCallId(data.callId);

        // If we initiated the call, we already auto-joined in handleInitiateCall
        // Only show incoming notification for recipients
        if (data.initiatorId !== currentUserId) {
          setIncomingCall(data);
        }
      });

      connection.on("UserJoinedCall", (data: { callId: string; userId: string; userName: string }) => {
        // Update call message status to Ongoing (1) when someone joins
        setMessages((prev) =>
          prev.map((m) =>
            m.callLogId === data.callId && m.callStatus === 0 ? { ...m, callStatus: 1 as 0 | 1 | 2 | 3 | 4 | 5 } : m,
          ),
        );
      });

      // Handled by the call itself. SignalR warns about messages without a handler.
      connection.on("UserLeftCall", () => {});

      connection.on("CallEnded", (data: { callId: string; duration: number | null; status: number }) => {
        if (callIdsRef.current.current === data.callId || callIdsRef.current.active === data.callId) {
          setIsInCall(false);
          setCurrentCall(null);
          setActiveCallId(null);
        }

        // Update the call message card in real-time
        setMessages((prev) =>
          prev.map((m) =>
            m.callLogId === data.callId
              ? {
                  ...m,
                  callStatus: data.status as 0 | 1 | 2 | 3 | 4 | 5,
                  callDurationSeconds: data.duration,
                }
              : m,
          ),
        );
      });

      connection.on("CallDeclined", (data: { callId: string; userId: string; status: number }) => {
        if (callIdsRef.current.incoming === data.callId) {
          setIncomingCall(null);
        }

        if (callIdsRef.current.current === data.callId || callIdsRef.current.active === data.callId) {
          setIsInCall(false);
          setCurrentCall(null);
          setActiveCallId(null);
        }

        // Update the call message card to show declined status
        setMessages((prev) =>
          prev.map((m) =>
            m.callLogId === data.callId
              ? {
                  ...m,
                  callStatus: data.status as 0 | 1 | 2 | 3 | 4 | 5,
                }
              : m,
          ),
        );
      });

      await connection.start();
      connectionRef.current = connection;
      setConnectionState("connected");

      // Join the selected conversation if one is already selected
      const conversationId = selectedConversationRef.current;
      if (conversationId) {
        try {
          await connection.invoke("JoinConversation", conversationId, true);
        } catch (error) {
          console.error("[Admin Chat] Failed to join conversation:", error);
        }
      }
    } catch (error) {
      console.error("[Admin Chat] Connection failed", error);
      setConnectionState("error");
    }
  }, [auth.tokens?.accessToken, currentUserId, fetchConversations, markConversationRead]);

  useEffect(() => {
    if (auth.tokens?.accessToken) {
      fetchConversations();
      startConnection();
    }
    return () => {
      connectionRef.current?.stop();
    };
  }, [auth.tokens?.accessToken, startConnection, fetchConversations]);

  useEffect(() => {
    if (selectedConversationId && auth.tokens?.accessToken) {
      fetchMessages(selectedConversationId);
      setTypingUsers([]);
      setReplyTo(null);

      const joinConversation = async () => {
        if (connectionRef.current?.state === signalR.HubConnectionState.Connected) {
          try {
            await connectionRef.current.invoke("JoinConversation", selectedConversationId, true);
            markConversationRead(selectedConversationId);
          } catch (error) {
            console.error("[Admin Chat] Failed to join conversation:", error);
          }
        }
      };
      joinConversation();

      return () => {
        if (connectionRef.current?.state === signalR.HubConnectionState.Connected) {
          connectionRef.current.invoke("LeaveConversation", selectedConversationId).catch(() => {});
        }
      };
    }
  }, [selectedConversationId, auth.tokens?.accessToken, fetchMessages, markConversationRead]);

  const handleSendMessage = useCallback(
    async (content: string, replyToMessageId?: string) => {
      if (!selectedConversationId || !connectionRef.current || !currentUserId) return;
      if (connectionState !== "connected") {
        toast.error("You are not connected. Reconnect, then send the message again.");
        return;
      }

      // Get reply info if replying
      const replyToMessage = replyToMessageId ? messages.find((m) => m.id === replyToMessageId) : null;

      // Optimistic update - show message immediately
      const optimisticId = `optimistic-${Date.now()}`;

      const optimisticMessage: ConversationMessage = {
        id: optimisticId,
        conversationId: selectedConversationId,
        participantId: "",
        senderId: currentUserId,
        senderName: auth.claims?.email || "You",
        content,
        isRead: false,
        readAt: null,
        isEdited: false,
        editedAt: null,
        isDeleted: false,
        deletedAt: null,
        createdAt: new Date().toISOString(),
        replyToMessageId: replyToMessageId || null,
        replyToContent: replyToMessage?.content || null,
        replyToSenderName: replyToMessage?.senderName || null,
        fileUrl: null,
        fileName: null,
        fileType: null,
        fileSize: null,
        voiceMessageUrl: null,
        voiceMessageDuration: null,
      };

      setMessages((prev) => [...prev, optimisticMessage]);

      // Update conversation list optimistically
      setConversations((prev) =>
        prev.map((c) =>
          c.id === selectedConversationId
            ? {
                ...c,
                lastMessage: {
                  id: optimisticId,
                  content,
                  senderId: currentUserId,
                  senderName: optimisticMessage.senderName,
                  isRead: false,
                  isDeleted: false,
                  isEdited: false,
                  createdAt: optimisticMessage.createdAt,
                },
                lastMessageAt: optimisticMessage.createdAt,
              }
            : c,
        ),
      );

      try {
        await connectionRef.current.invoke("SendMessage", selectedConversationId, content, replyToMessageId || null);
      } catch (error) {
        console.error("[Admin Chat] Failed to send message", error);
        // Remove optimistic message on failure
        setMessages((prev) => prev.filter((m) => m.id !== optimisticId));

        toast.error("The message could not be sent. Try again.");
      }
    },
    [selectedConversationId, currentUserId, auth.claims, messages, connectionState],
  );

  const handleSendFile = useCallback(
    async (file: File, content: string, replyToMessageId?: string) => {
      if (!selectedConversationId || !connectionRef.current || !currentUserId) return;

      // Create optimistic file message
      const optimisticId = `optimistic-file-${Date.now()}`;
      const replyToMessage = replyToMessageId ? messages.find((m) => m.id === replyToMessageId) : null;

      const optimisticMessage: ConversationMessage = {
        id: optimisticId,
        conversationId: selectedConversationId,
        participantId: "",
        senderId: currentUserId,
        senderName: auth.claims?.email || "Admin",
        content: content || file.name,
        isRead: false,
        readAt: null,
        isEdited: false,
        editedAt: null,
        isDeleted: false,
        deletedAt: null,
        createdAt: new Date().toISOString(),
        replyToMessageId: replyToMessageId || null,
        replyToContent: replyToMessage?.content || null,
        replyToSenderName: replyToMessage?.senderName || null,
        fileUrl: URL.createObjectURL(file),
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        voiceMessageUrl: null,
        voiceMessageDuration: null,
      };

      // Show optimistic message immediately
      setMessages((prev) => [...prev, optimisticMessage]);

      try {
        const uploadResult = await uploadFile(selectedConversationId, file);
        if (!uploadResult) {
          // Remove optimistic message on failure
          setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
          toast.error("The file could not be uploaded.");
          return;
        }
        await connectionRef.current.invoke(
          "SendMessageWithFile",
          selectedConversationId,
          content,
          uploadResult.assetId,
          uploadResult.fileUrl,
          uploadResult.fileName,
          uploadResult.fileType,
          uploadResult.fileSize,
          replyToMessageId || null,
        );
      } catch (error) {
        console.error("[Admin Chat] Failed to send file message", error);
        // Remove optimistic message on failure
        setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
        toast.error("The file could not be sent.");
      }
    },
    [selectedConversationId, uploadFile, currentUserId, auth.claims, messages],
  );

  const handleSendVoice = useCallback(
    async (blob: Blob, duration: number, replyToMessageId?: string) => {
      if (!selectedConversationId || !connectionRef.current) return;
      try {
        const uploadResult = await uploadVoice(selectedConversationId, blob, duration);
        if (!uploadResult) {
          toast.error("The voice message could not be uploaded.");
          return;
        }
        await connectionRef.current.invoke(
          "SendVoiceMessage",
          selectedConversationId,
          uploadResult.assetId,
          uploadResult.voiceUrl,
          uploadResult.duration,
          replyToMessageId || null,
        );
      } catch (error) {
        console.error("[Admin Chat] Failed to send voice message", error);
        toast.error("The voice message could not be sent.");
      }
    },
    [selectedConversationId, uploadVoice],
  );

  const handleEditMessage = useCallback(
    async (messageId: string, newContent: string) => {
      if (!connectionRef.current) return;
      // Skip optimistic messages (non-GUID IDs)
      if (messageId.startsWith("optimistic-")) return;

      // Optimistic update
      const originalMessage = messages.find((m) => m.id === messageId);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, content: newContent, isEdited: true, editedAt: new Date().toISOString() } : m,
        ),
      );

      try {
        await connectionRef.current.invoke("EditMessage", messageId, newContent);
      } catch (error) {
        console.error("[Admin Chat] Failed to edit message", error);
        toast.error("The message could not be changed.");
        // Revert on failure
        if (originalMessage) {
          setMessages((prev) => prev.map((m) => (m.id === messageId ? originalMessage : m)));
        }
      }
    },
    [messages],
  );

  const handleDeleteMessage = useCallback(
    async (messageId: string) => {
      if (!connectionRef.current) return;
      // Skip optimistic messages (non-GUID IDs)
      if (messageId.startsWith("optimistic-")) return;

      // Optimistic update
      const originalMessage = messages.find((m) => m.id === messageId);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, content: "This message was deleted", isDeleted: true, deletedAt: new Date().toISOString() }
            : m,
        ),
      );

      try {
        await connectionRef.current.invoke("DeleteMessage", messageId);
      } catch (error) {
        console.error("[Admin Chat] Failed to delete message", error);
        toast.error("The message could not be deleted.");
        // Revert on failure
        if (originalMessage) {
          setMessages((prev) => prev.map((m) => (m.id === messageId ? originalMessage : m)));
        }
      }
    },
    [messages],
  );

  const handleTypingStart = useCallback(() => {
    if (!selectedConversationId || !connectionRef.current) return;
    connectionRef.current.invoke("StartTyping", selectedConversationId).catch(() => {});
  }, [selectedConversationId]);

  const handleTypingStop = useCallback(() => {
    if (!selectedConversationId || !connectionRef.current) return;
    connectionRef.current.invoke("StopTyping", selectedConversationId).catch(() => {});
  }, [selectedConversationId]);

  // Call handlers
  const handleInitiateCall = useCallback(
    async (callType: CallType) => {
      if (!selectedConversationId || !connectionRef.current || !auth.tokens?.accessToken) return;

      try {
        // Invoke InitiateCall - server will return the callId
        const callId = await connectionRef.current.invoke<string>("InitiateCall", selectedConversationId, callType);

        // Immediately get token and join the call as the initiator
        if (callId) {
          setActiveCallId(callId);

          const response = await fetch(`${API_URL}/conversation/call/${callId}/token`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${auth.tokens.accessToken}`,
            },
          });

          if (response.ok) {
            const tokenData: CallTokenResponse = await response.json();
            setCurrentCall({
              callId,
              token: tokenData.token,
              isCaller: true,
              callType,
            });
            setIsInCall(true);
          } else {
            console.error("[Admin Chat] Failed to get call token");
            toast.error("The call could not start. Try again.");
          }
        }
      } catch (error) {
        console.error("[Admin Chat] Failed to initiate call:", error);
        toast.error("The call could not start. Try again.");
      }
    },
    [selectedConversationId, auth.tokens?.accessToken],
  );

  const handleAnswerCall = useCallback(
    async (callId: string, callType: CallType) => {
      if (!connectionRef.current || !auth.tokens?.accessToken) return;

      try {
        await connectionRef.current.invoke("AnswerCall", callId);

        const response = await authorizedFetch(`${API_URL}/conversation/call/${callId}/token`, {
          method: "POST",
        });

        if (!response.ok) {
          throw new Error("Failed to get call token");
        }

        const tokenData: CallTokenResponse = await response.json();

        setCurrentCall({
          callId,
          token: tokenData.token,
          isCaller: false,
          callType,
        });
        setIsInCall(true);
        setIncomingCall(null);
      } catch (error) {
        console.error("[Admin Chat] Failed to answer call:", error);
        toast.error("You could not join the call. Try again.");
      }
    },
    [auth.tokens?.accessToken, authorizedFetch],
  );

  const handleDeclineCall = useCallback(async (callId: string) => {
    if (!connectionRef.current) return;

    try {
      await connectionRef.current.invoke("DeclineCall", callId);
      setIncomingCall(null);
    } catch (error) {
      console.error("[Admin Chat] Failed to decline call:", error);
    }
  }, []);

  const handleLeaveCall = useCallback(async () => {
    if (!currentCall || !connectionRef.current) return;

    try {
      await connectionRef.current.invoke("EndCall", currentCall.callId);
    } catch (error) {
      console.error("[Admin Chat] Failed to leave call:", error);
    } finally {
      setIsInCall(false);
      setCurrentCall(null);
      setActiveCallId(null);
    }
  }, [currentCall]);

  const handleJoinActiveCall = useCallback(
    async (callLogId: string) => {
      if (!connectionRef.current || !auth.tokens?.accessToken) return;

      try {
        // Get call details first
        const detailsResponse = await authorizedFetch(`${API_URL}/conversation/call/${callLogId}`);
        if (!detailsResponse.ok) {
          throw new Error("Failed to get call details");
        }
        const callDetails = (await detailsResponse.json()) as { status: number; type: number };

        // Only join if call is still active (Ongoing = 1)
        if (callDetails.status !== 1) {
          toast.error("This call has ended.");
          return;
        }

        await connectionRef.current.invoke("AnswerCall", callLogId);

        const response = await authorizedFetch(`${API_URL}/conversation/call/${callLogId}/token`, {
          method: "POST",
        });

        if (!response.ok) {
          throw new Error("Failed to get call token");
        }

        const tokenData: CallTokenResponse = await response.json();

        setCurrentCall({
          callId: callLogId,
          token: tokenData.token,
          isCaller: false,
          callType: callDetails.type as CallType,
        });
        setIsInCall(true);
        setIncomingCall(null);
      } catch (error) {
        console.error("[Admin Chat] Failed to join call:", error);
        toast.error("You could not join the call. Try again.");
      }
    },
    [auth.tokens?.accessToken, authorizedFetch],
  );

  const selectedConversation = conversations.find((c) => c.id === selectedConversationId);

  return (
    <>
      <ConversationWorkspace
        activeCallId={activeCallId}
        connectionState={connectionState}
        controls={
          selectedConversation && (
            <>
              <Select
                onValueChange={(value) =>
                  updateConversationStatus(selectedConversation.id, Number(value) as ConversationStatus)
                }
                value={String(selectedConversation.status)}
              >
                <SelectTrigger aria-label="Status" className="w-32 max-lg:flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {Object.entries(ConversationStatusLabels).map(([value, label]) => (
                      // A conversation is pending only until someone answers it
                      <SelectItem disabled={value === "0"} key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Select
                onValueChange={(value) =>
                  updateConversationPriority(selectedConversation.id, Number(value) as ConversationPriority)
                }
                value={String(selectedConversation.priority)}
              >
                <SelectTrigger aria-label="Priority" className="w-32 max-lg:flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {Object.entries(ConversationPriorityLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </>
          )
        }
        conversations={conversations}
        currentCallId={currentCall?.callId ?? null}
        currentUserId={currentUserId}
        emptyMessage="Questions from customers appear here."
        isInCall={isInCall}
        isStaff
        isUploading={isUploading}
        listOpen={listOpen}
        loadingConversations={isLoadingConversations}
        loadingMessages={isLoadingMessages}
        messages={messages}
        onCancelReply={() => setReplyTo(null)}
        onDeclineCall={handleDeclineCall}
        onDelete={handleDeleteMessage}
        onEdit={handleEditMessage}
        onInitiateCall={handleInitiateCall}
        onJoinCall={handleJoinActiveCall}
        onListOpenChange={setListOpen}
        onReconnect={startConnection}
        onRefresh={fetchConversations}
        onReply={setReplyTo}
        onSelect={openConversation}
        onSend={handleSendMessage}
        onSendFile={handleSendFile}
        onSendVoice={handleSendVoice}
        onSummarize={() => setSummaryOpen(true)}
        onTypingStart={handleTypingStart}
        onTypingStop={handleTypingStop}
        replyTo={replyTo}
        selectedId={selectedConversationId}
        title="Support Inbox"
        typingUsers={typingUsers}
      />

      {/* AI Summary Dialog */}
      {selectedConversationId && (
        <ConversationSummaryDialog
          authorizedFetch={authorizedFetch}
          conversationId={selectedConversationId}
          isOpen={summaryOpen}
          onClose={() => setSummaryOpen(false)}
        />
      )}

      {/* Call Interface */}
      {isInCall && currentCall && (
        <CallInterface
          accessToken={auth.tokens?.accessToken || ""}
          callId={currentCall.callId}
          callType={currentCall.callType}
          isCaller={currentCall.isCaller}
          onLeave={handleLeaveCall}
          token={currentCall.token}
        />
      )}

      {/* Incoming Call Notification */}
      {incomingCall && !isInCall && (
        <IncomingCallNotification
          callerName={incomingCall.initiatorName}
          callType={incomingCall.callType}
          onAnswer={() => handleAnswerCall(incomingCall.callId, incomingCall.callType)}
          onDecline={() => handleDeclineCall(incomingCall.callId)}
        />
      )}
    </>
  );
}
