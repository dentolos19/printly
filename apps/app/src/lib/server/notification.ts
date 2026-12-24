// Notification types matching backend enum
export enum NotificationType {
  ConversationCreated = 0,
  ConversationAssigned = 1,
  ConversationStatusChanged = 2,
  ConversationPriorityChanged = 3,
  NewMessage = 4,
  ConversationClosed = 5,
  MentionedInMessage = 6,
  AdminJoinedConversation = 7,
  BroadcastSent = 8,
  // Refund notifications
  RefundRequested = 9,
  RefundApproved = 10,
  RefundRejected = 11,
  RefundCompleted = 12,
  // Community notifications
  NewFollower = 20,
  PostLiked = 21,
  PostCommented = 22,
  CommentReplied = 23,
  Mentioned = 24,
  FollowRequested = 25,
  FollowRequestApproved = 26,
  CommentReacted = 27,
  PostShared = 28,
}

// Real-time notification from SignalR (may have slightly different format)
export type RealTimeNotification = {
  id: string;
  type: string;
  title: string;
  message: string;
  conversationId?: string | null;
  priority: string;
  actionUrl?: string | null;
  createdAt: string;
  isRead?: boolean;
  isArchived?: boolean;
};
