import type { ServerFetch } from "#/lib/types";

import { jsonRequest, send, sendForJson, toQuery } from "./request";

export enum CallType {
  Audio = 0,
  Video = 1,
}

export enum CallStatus {
  Ringing = 0,
  Ongoing = 1,
  Completed = 2,
  Missed = 3,
  Declined = 4,
  Failed = 5,
}

export type IncomingCallData = {
  callId: string;
  conversationId: string;
  initiatorId: string;
  initiatorName: string;
  callType: CallType;
  status: CallStatus;
};

export type ConversationParticipantRole = 0 | 1; // 0 = Member, 1 = Admin

export type ConversationStatus = 0 | 1 | 2 | 3; // Pending, Active, Resolved, Closed

export type ConversationPriority = 0 | 1 | 2 | 3; // Low, Normal, High, Urgent

export type ConversationParticipant = {
  id: string;
  userno: string;
  name: string;
  email: string;
  role: ConversationParticipantRole;
  isCurrentUser: boolean;
};

export type ConversationMessage = {
  id: string;
  conversationId: string;
  participantId: string;
  senderId: string;
  senderName: string;
  content: string;
  isRead: boolean;
  readAt?: string | null;
  isEdited: boolean;
  editedAt?: string | null;
  isDeleted: boolean;
  deletedAt?: string | null;
  createdAt: string;
  replyToMessageId?: string | null;
  replyToContent?: string | null;
  replyToSenderName?: string | null;
  // File attachment fields
  assetId?: string | null;
  fileUrl?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  fileSize?: number | null;
  // Voice message fields
  voiceMessageUrl?: string | null;
  voiceMessageDuration?: number | null;
  // Call message fields
  isCallMessage?: boolean;
  callLogId?: string | null;
  callType?: CallType | null;
  callStatus?: CallStatus | null;
  callDurationSeconds?: number | null;
  callInitiatorId?: string | null;
  callInitiatorName?: string | null;
};

export type MessagePreview = {
  id: string;
  content: string;
  senderId: string;
  senderName: string;
  isRead: boolean;
  isDeleted: boolean;
  isEdited: boolean;
  createdAt: string;
};

export type ConversationSummary = {
  id: string;
  subject?: string | null;
  customerId: string;
  customerName: string;
  supportMode: boolean;
  status: ConversationStatus;
  priority: ConversationPriority;
  orderId?: string | null;
  lastMessageAt?: string | null;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
  lastMessage?: MessagePreview | null;
  participants: ConversationParticipant[];
  // Assignment fields
  assignedToAdminId?: string | null;
  assignedToAdminName?: string | null;
};

export type ConversationSummaryResponse = {
  summary: string;
  keyPoints: string[];
  sentiment: "positive" | "neutral" | "negative";
  resolved: boolean;
  actionItems: string[];
  messageCount: number;
  durationMinutes: number;
};

export type UploadedFile = {
  assetId: string;
  fileUrl: string;
  fileName: string;
  fileType: string;
  fileSize: number;
};

export type UploadedVoice = {
  assetId: string;
  voiceUrl: string;
  duration: number;
};

export default function initConversationController(fetch: ServerFetch) {
  return {
    getConversations: (query: { includeAllForStaff?: boolean }): Promise<ConversationSummary[]> =>
      sendForJson(fetch(`/conversation${toQuery(query)}`), "Failed to fetch conversations"),

    startConversation: (data: { subject: string; initialMessage: string | null }): Promise<ConversationSummary> =>
      sendForJson(fetch("/conversation/support", jsonRequest("POST", data)), "The conversation could not be started."),

    updateStatus: async (id: string, status: ConversationStatus): Promise<void> => {
      await send(
        fetch(`/conversation/${id}/status`, jsonRequest("PATCH", { status })),
        "The status could not be changed.",
      );
    },

    updatePriority: async (id: string, priority: ConversationPriority): Promise<void> => {
      await send(
        fetch(`/conversation/${id}/priority`, jsonRequest("PATCH", { priority })),
        "The priority could not be changed.",
      );
    },

    getMessages: (id: string): Promise<ConversationMessage[]> =>
      sendForJson(fetch(`/conversation/${id}/messages?take=200`), "Failed to fetch messages"),

    markRead: async (id: string): Promise<void> => {
      await send(fetch(`/conversation/${id}/read`, { method: "POST" }), "Failed to mark as read");
    },

    summarize: (id: string): Promise<ConversationSummaryResponse> =>
      sendForJson(fetch(`/conversation/${id}/summary`, { method: "POST" }), "The summary could not be made."),

    uploadFile: (id: string, file: File): Promise<UploadedFile> => {
      const body = new FormData();
      body.append("file", file);
      return sendForJson(fetch(`/conversation/${id}/upload-file`, { method: "POST", body }), "Failed to upload file");
    },

    uploadVoice: (id: string, audio: Blob, duration: number): Promise<UploadedVoice> => {
      const body = new FormData();
      body.append("audioFile", audio, "voice-message.webm");
      body.append("duration", duration.toString());
      return sendForJson(fetch(`/conversation/${id}/upload-voice`, { method: "POST", body }), "Failed to upload voice");
    },

    getCall: (callId: string): Promise<{ status: CallStatus; type: CallType }> =>
      sendForJson(fetch(`/conversation/call/${callId}`), "Failed to get call details"),

    getCallToken: (callId: string): Promise<{ token: string }> =>
      sendForJson(fetch(`/conversation/call/${callId}/token`, { method: "POST" }), "Failed to get call token"),

    getCallNotes: (callId: string): Promise<{ notes: string; transcript: string }> =>
      sendForJson(fetch(`/conversation/call/${callId}/notes`, { method: "POST" }), "The notes could not be made."),

    uploadCallRecording: async (callId: string, audio: Blob): Promise<void> => {
      const body = new FormData();
      body.append("audioFile", audio, "call-recording.webm");
      await send(
        fetch(`/conversation/call/${callId}/upload-recording`, { method: "POST", body }),
        "Failed to upload the recording",
      );
    },
  };
}
