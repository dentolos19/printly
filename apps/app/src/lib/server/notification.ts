import type { ServerFetch } from "#/lib/types";

import { send, sendForJson, toQuery } from "./request";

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

export type Notification = {
  id: string;
  /** The API sends a type as a number, and the real-time hub sends it as a name. */
  type: NotificationType | keyof typeof NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  isArchived: boolean;
  actionUrl?: string | null;
  createdAt: string;
};

export default function initNotificationController(fetch: ServerFetch) {
  return {
    getNotifications: (query: { includeArchived?: boolean; limit: number }): Promise<Notification[]> =>
      sendForJson(fetch(`/notification${toQuery(query)}`), "Failed to fetch notifications"),

    getUnreadCount: (): Promise<number> =>
      sendForJson(fetch("/notification/unread-count"), "Failed to fetch the unread count"),

    markRead: async (id: string): Promise<void> => {
      await send(fetch(`/notification/${id}/mark-read`, { method: "POST" }), "Failed to mark as read");
    },

    markAllRead: async (): Promise<void> => {
      await send(fetch("/notification/mark-all-read", { method: "POST" }), "Failed to mark all as read");
    },

    archive: async (id: string): Promise<void> => {
      await send(fetch(`/notification/${id}/archive`, { method: "POST" }), "Failed to archive");
    },

    delete: async (id: string): Promise<void> => {
      await send(fetch(`/notification/${id}`, { method: "DELETE" }), "Failed to delete");
    },

    deleteAll: async (): Promise<void> => {
      await send(fetch("/notification/all", { method: "DELETE" }), "Failed to delete all");
    },
  };
}
