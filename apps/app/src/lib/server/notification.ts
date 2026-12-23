import type { ServerFetch } from "#/lib/types";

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

export async function markAsRead(serverFetch: ServerFetch, id: string): Promise<void> {
  const response = await serverFetch(`/notification/${id}/mark-read`, {
    method: "POST",
  });
  if (!response.ok) {
    throw new Error("Failed to mark notification as read");
  }
}

export async function markAllAsRead(serverFetch: ServerFetch): Promise<{ count: number }> {
  const response = await serverFetch("/notification/mark-all-read", {
    method: "POST",
  });
  if (!response.ok) {
    throw new Error("Failed to mark all notifications as read");
  }
  return response.json();
}

export async function archiveNotification(serverFetch: ServerFetch, id: string): Promise<void> {
  const response = await serverFetch(`/notification/${id}/archive`, {
    method: "POST",
  });
  if (!response.ok) {
    throw new Error("Failed to archive notification");
  }
}

export async function deleteNotification(serverFetch: ServerFetch, id: string): Promise<void> {
  const response = await serverFetch(`/notification/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error("Failed to delete notification");
  }
}
