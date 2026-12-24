import * as signalR from "@microsoft/signalr";
import { useNavigate } from "@tanstack/react-router";
import { Bell, CheckCheck } from "lucide-react";
import { type ComponentProps, useCallback, useEffect, useState } from "react";

import { NotificationItem } from "#/components/notification-item";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "#/components/ui/dropdown-menu";
import { useAuth } from "#/lib/providers/auth";
import type { RealTimeNotification } from "#/lib/server/notification";
import { API_URL } from "#/lib/server/request";
import { cn } from "#/lib/utils";

interface Notification {
  id: string;
  type: number | string;
  title: string;
  message: string;
  conversationId?: string | null;
  isRead: boolean;
  readAt?: string | null;
  isArchived: boolean;
  priority: string;
  actionUrl?: string | null;
  createdAt: string;
}

export function NotificationBell({ className, ...props }: ComponentProps<typeof Button>) {
  const { tokens, isInitialized } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  // Fetch notifications
  const fetchNotifications = useCallback(async () => {
    if (!tokens?.accessToken) return;

    try {
      const response = await fetch(`${API_URL}/notification?limit=10`, {
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      });

      if (response.ok) {
        const data: Notification[] = await response.json();
        setNotifications(data);
      }
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    }
  }, [tokens?.accessToken]);

  // Fetch unread count
  const fetchUnreadCount = useCallback(async () => {
    if (!tokens?.accessToken) return;

    try {
      const response = await fetch(`${API_URL}/notification/unread-count`, {
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      });

      if (response.ok) {
        const count: number = await response.json();
        setUnreadCount(count);
      } else {
        console.error("[NotificationBell] Error fetching unread count:", response.status);
      }
    } catch (error) {
      console.error("Failed to fetch unread count:", error);
    }
  }, [tokens?.accessToken]);

  // Mark as read
  const markAsRead = async (id: string) => {
    if (!tokens?.accessToken) return;

    try {
      await fetch(`${API_URL}/notification/${id}/mark-read`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      });

      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (error) {
      console.error("Failed to mark as read:", error);
    }
  };

  // Mark all as read
  const markAllAsRead = async () => {
    if (!tokens?.accessToken) return;

    try {
      await fetch(`${API_URL}/notification/mark-all-read`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      });

      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error("Failed to mark all as read:", error);
    }
  };

  // Archive notification
  const archiveNotification = async (id: string) => {
    if (!tokens?.accessToken) return;

    try {
      await fetch(`${API_URL}/notification/${id}/archive`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      });

      setNotifications((prev) => prev.filter((n) => n.id !== id));
      await fetchUnreadCount();
    } catch (error) {
      console.error("Failed to archive:", error);
    }
  };

  // Delete notification
  const deleteNotification = async (id: string) => {
    if (!tokens?.accessToken) return;

    try {
      await fetch(`${API_URL}/notification/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      });

      setNotifications((prev) => prev.filter((n) => n.id !== id));
      await fetchUnreadCount();
    } catch (error) {
      console.error("Failed to delete:", error);
    }
  };

  // Handle notification click
  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.isRead) {
      await markAsRead(notification.id);
    }

    if (notification.actionUrl) {
      window.location.href = notification.actionUrl;
      setIsOpen(false);
    }
  };

  // Poll for new notifications every 15 seconds
  useEffect(() => {
    if (!isInitialized || !tokens?.accessToken) return;

    const pollInterval = setInterval(() => {
      fetchUnreadCount();
      // Only fetch notifications list if dropdown is open
      if (isOpen) {
        fetchNotifications();
      }
    }, 15000);

    return () => clearInterval(pollInterval);
  }, [isInitialized, tokens?.accessToken, isOpen, fetchNotifications, fetchUnreadCount]);

  // Initial load
  useEffect(() => {
    fetchNotifications();
    fetchUnreadCount();

    // Request browser notification permission
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission();
      }
    }
  }, [fetchNotifications, fetchUnreadCount]);

  // Setup SignalR for real-time notifications
  useEffect(() => {
    if (!isInitialized || !tokens?.accessToken) return;

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${API_URL}/hubs/conversation`, {
        accessTokenFactory: () => tokens.accessToken,
      })
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.Warning)
      .build();

    connection.on("ReceiveNotification", (notification: RealTimeNotification) => {
      const formattedNotification: Notification = {
        id: notification.id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        conversationId: notification.conversationId,
        isRead: false,
        isArchived: false,
        priority: notification.priority || "Normal",
        actionUrl: notification.actionUrl,
        createdAt: notification.createdAt,
      };

      // Add to list (at the beginning)
      setNotifications((prev) => [formattedNotification, ...prev].slice(0, 10));
      setUnreadCount((prev) => prev + 1);

      // Play notification sound
      try {
        const audio = new Audio("/assets/notification.wav");
        audio.volume = 0.5;
        audio.play().catch(() => {
          // Silently fail if autoplay is blocked
        });
      } catch (error) {
        console.error("Failed to play notification sound:", error);
      }

      // Show browser notification if document is hidden
      if (document.hidden && typeof window !== "undefined" && "Notification" in window) {
        if (Notification.permission === "granted") {
          new window.Notification(notification.title, {
            body: notification.message,
            icon: "/icon.png",
          });
        }
      }
    });

    const started = connection.start().catch((err) => {
      console.error("[NotificationBell] SignalR connection error:", err);
    });

    return () => {
      void started.then(() => connection.stop());
    };
  }, [isInitialized, tokens?.accessToken]);

  return (
    <DropdownMenu onOpenChange={setIsOpen} open={isOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
          className={cn("relative", className)}
          size="icon"
          variant="ghost"
          {...props}
        >
          <Bell className="size-5" />
          {unreadCount > 0 && (
            <Badge
              aria-hidden
              className="absolute -top-0.5 -right-0.5 h-4 min-w-4 bg-destructive px-1 text-[0.625rem] text-background tabular-nums dark:bg-destructive"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(25rem,calc(100vw-1rem))] p-0">
        <div className="flex min-h-14 items-center justify-between gap-2 border-b px-4 py-2">
          <h2 className="font-semibold">Notifications</h2>
          {unreadCount > 0 && (
            <Button onClick={markAllAsRead} size="sm" variant="ghost">
              <CheckCheck data-icon="inline-start" />
              Mark All Read
            </Button>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-12 text-center text-sm text-muted-foreground">
            <Bell aria-hidden className="size-6" />
            <p>No notifications yet.</p>
          </div>
        ) : (
          <ul className="max-h-[min(25rem,60dvh)] divide-y overflow-y-auto overscroll-contain">
            {notifications.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                onArchive={() => archiveNotification(notification.id)}
                onDelete={() => deleteNotification(notification.id)}
                onOpen={() => handleNotificationClick(notification)}
              />
            ))}
          </ul>
        )}

        <div className="border-t p-2">
          <Button
            className="w-full"
            onClick={() => {
              navigate({ to: "/notifications" });
              setIsOpen(false);
            }}
            variant="ghost"
          >
            View All Notifications
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
