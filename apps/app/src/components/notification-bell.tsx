import { useNavigate } from "@tanstack/react-router";
import { Bell, CheckCheck } from "lucide-react";
import { type ComponentProps, useCallback, useEffect, useState } from "react";

import { NotificationItem } from "#/components/notification-item";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "#/components/ui/dropdown-menu";
import { useLiveNotifications } from "#/hooks/use-live-notifications";
import { useAuth } from "#/lib/providers/auth";
import { useServer } from "#/lib/providers/server";
import type { Notification } from "#/lib/server/notification";
import { cn } from "#/lib/utils";

export function NotificationBell({ className, ...props }: ComponentProps<typeof Button>) {
  const { claims } = useAuth();
  const { api } = useServer();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const isSignedIn = claims !== null;

  const fetchNotifications = useCallback(async () => {
    try {
      setNotifications(await api.notification.getNotifications({ limit: 10 }));
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    }
  }, [api.notification]);

  const fetchUnreadCount = useCallback(async () => {
    try {
      setUnreadCount(await api.notification.getUnreadCount());
    } catch (error) {
      console.error("Failed to fetch the unread count:", error);
    }
  }, [api.notification]);

  const markAsRead = async (id: string) => {
    try {
      await api.notification.markRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (error) {
      console.error("Failed to mark as read:", error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.notification.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error("Failed to mark all as read:", error);
    }
  };

  const removeNotification = async (id: string, request: Promise<void>) => {
    try {
      await request;
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      await fetchUnreadCount();
    } catch (error) {
      console.error("Failed to remove the notification:", error);
    }
  };

  const openNotification = async (notification: Notification) => {
    if (!notification.isRead) await markAsRead(notification.id);
    if (notification.actionUrl) {
      window.location.href = notification.actionUrl;
      setIsOpen(false);
    }
  };

  // Catches what the live connection missed
  useEffect(() => {
    if (!isSignedIn) return;

    const pollInterval = setInterval(() => {
      fetchUnreadCount();
      if (isOpen) fetchNotifications();
    }, 15000);

    return () => clearInterval(pollInterval);
  }, [isSignedIn, isOpen, fetchNotifications, fetchUnreadCount]);

  useEffect(() => {
    if (!isSignedIn) return;

    fetchNotifications();
    fetchUnreadCount();
    if ("Notification" in window && window.Notification.permission === "default") {
      void window.Notification.requestPermission();
    }
  }, [isSignedIn, fetchNotifications, fetchUnreadCount]);

  useLiveNotifications((notification) => {
    setNotifications((prev) => [notification, ...prev].slice(0, 10));
    setUnreadCount((prev) => prev + 1);

    const audio = new Audio("/assets/notification.wav");
    audio.volume = 0.5;
    // Browsers block sound until someone uses the page
    audio.play().catch(() => {});

    if (document.hidden && "Notification" in window && window.Notification.permission === "granted") {
      new window.Notification(notification.title, { body: notification.message, icon: "/icon.png" });
    }
  });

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
                onArchive={() => removeNotification(notification.id, api.notification.archive(notification.id))}
                onDelete={() => removeNotification(notification.id, api.notification.delete(notification.id))}
                onOpen={() => openNotification(notification)}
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
