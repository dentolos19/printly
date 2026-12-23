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
  callType?: 0 | 1 | null; // 0 = Audio, 1 = Video
  callStatus?: 0 | 1 | 2 | 3 | 4 | 5 | null; // Ringing, Ongoing, Completed, Missed, Declined, Failed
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
