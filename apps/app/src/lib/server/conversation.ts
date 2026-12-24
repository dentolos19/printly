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

export type CallTokenResponse = {
  token: string;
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
