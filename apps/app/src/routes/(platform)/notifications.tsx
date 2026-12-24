import * as signalR from "@microsoft/signalr";
import { createFileRoute } from "@tanstack/react-router";
import { ArchiveIcon, Bell, CheckCheck, Inbox, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { ConfirmDialog } from "#/components/confirm-dialog";
import { NotificationItem } from "#/components/notification-item";
import { Page, PageHeader } from "#/components/page";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "#/components/ui/empty";
import { Skeleton } from "#/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { useAuth } from "#/lib/providers/auth";
import type { RealTimeNotification } from "#/lib/server/notification";
import { API_URL } from "#/lib/server/request";

interface Notification {
  id: string;
  type: number | string;
  title: string;
  message: string;
  conversationId?: string;
  isRead: boolean;
  readAt?: string;
  isArchived: boolean;
  priority: string;
  actionUrl?: string;
  createdAt: string;
}

function NotificationsPage() {
  const { tokens, isInitialized } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [archivedNotifications, setArchivedNotifications] = useState<Notification[]>([]);
  const [activeTab, setActiveTab] = useState("all");
  const [isLoading, setIsLoading] = useState(true);

  const fetchNotifications = useCallback(
    async (includeArchived = false) => {
      if (!tokens?.accessToken) return;

      try {
        const response = await fetch(`${API_URL}/notification?includeArchived=${includeArchived}&limit=100`, {
          headers: { Authorization: `Bearer ${tokens.accessToken}` },
        });

        if (response.ok) {
          const data: Notification[] = await response.json();
          if (includeArchived) {
            setArchivedNotifications(data.filter((n: Notification) => n.isArchived));
          } else {
            setNotifications(data.filter((n: Notification) => !n.isArchived));
          }
        } else {
          console.error("[Notifications] API error response:", await response.text());
        }
      } catch (error) {
        console.error("Failed to fetch notifications:", error);
      }
    },
    [tokens?.accessToken],
  );

  const markAsRead = async (id: string) => {
    if (!tokens?.accessToken) return;

    try {
      await fetch(`${API_URL}/notification/${id}/mark-read`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      });

      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch (error) {
      console.error("Failed to mark as read:", error);
    }
  };

  const markAllAsRead = async () => {
    if (!tokens?.accessToken) return;

    try {
      await fetch(`${API_URL}/notification/mark-all-read`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      });

      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (error) {
      console.error("Failed to mark all as read:", error);
    }
  };

  const archiveNotification = async (id: string) => {
    if (!tokens?.accessToken) return;

    try {
      await fetch(`${API_URL}/notification/${id}/archive`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      });

      setNotifications((prev) => prev.filter((n) => n.id !== id));
      await fetchNotifications(true);
    } catch (error) {
      console.error("Failed to archive:", error);
    }
  };

  const deleteNotification = async (id: string) => {
    if (!tokens?.accessToken) return;

    try {
      await fetch(`${API_URL}/notification/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      });

      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setArchivedNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (error) {
      console.error("Failed to delete:", error);
    }
  };

  const deleteAll = async () => {
    if (!tokens?.accessToken) return;

    try {
      await fetch(`${API_URL}/notification/all`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      });

      setNotifications([]);
      setArchivedNotifications([]);
    } catch (error) {
      console.error("Failed to delete all:", error);
    }
  };

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.isRead) {
      await markAsRead(notification.id);
    }

    if (notification.actionUrl) {
      window.location.href = notification.actionUrl;
    }
  };

  // Initial load and polling for new notifications (every 30 seconds as backup)
  useEffect(() => {
    void Promise.all([fetchNotifications(false), fetchNotifications(true)]).finally(() => setIsLoading(false));

    const pollInterval = setInterval(() => {
      fetchNotifications(false);
    }, 30000);

    return () => clearInterval(pollInterval);
  }, [fetchNotifications]);

  // Real-time notifications via SignalR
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
        conversationId: notification.conversationId ?? undefined,
        isRead: false,
        isArchived: false,
        priority: notification.priority || "Normal",
        actionUrl: notification.actionUrl ?? undefined,
        createdAt: notification.createdAt,
      };

      setNotifications((prev) => [formattedNotification, ...prev]);
    });

    const started = connection.start().catch((err) => {
      console.error("[Notifications] SignalR connection error:", err);
    });

    return () => {
      void started.then(() => connection.stop());
    };
  }, [isInitialized, tokens?.accessToken]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isConfirmingDelete, setConfirmingDelete] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([fetchNotifications(false), fetchNotifications(true)]);
    setIsRefreshing(false);
  };

  const renderList = (list: Notification[], isArchive: boolean) => {
    if (isLoading) {
      return (
        <div aria-busy className="flex flex-col gap-px">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton className="h-20 rounded-none first:rounded-t-xl last:rounded-b-xl" key={index} />
          ))}
        </div>
      );
    }

    if (list.length === 0) {
      return (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">{isArchive ? <ArchiveIcon /> : <Bell />}</EmptyMedia>
            <EmptyTitle>{isArchive ? "No Archived Notifications" : "No Notifications"}</EmptyTitle>
            <EmptyDescription>
              {isArchive
                ? "Notifications you archive are kept here."
                : "Updates about your orders, chats, and posts show up here."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }

    return (
      <ul className="divide-y overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        {list.map((notification) => (
          <NotificationItem
            key={notification.id}
            notification={notification}
            onArchive={isArchive ? undefined : () => archiveNotification(notification.id)}
            onDelete={() => deleteNotification(notification.id)}
            onOpen={() => handleNotificationClick(notification)}
          />
        ))}
      </ul>
    );
  };

  return (
    <Page width="narrow">
      <PageHeader
        actions={
          <>
            <Button disabled={isRefreshing} onClick={handleRefresh} size="sm" variant="outline">
              <RefreshCw className={isRefreshing ? "animate-spin" : undefined} data-icon="inline-start" />
              Refresh
            </Button>
            {unreadCount > 0 && (
              <Button onClick={markAllAsRead} size="sm" variant="outline">
                <CheckCheck data-icon="inline-start" />
                Mark All Read
              </Button>
            )}
            <Button
              disabled={notifications.length + archivedNotifications.length === 0}
              onClick={() => setConfirmingDelete(true)}
              size="sm"
              variant="outline"
            >
              <Trash2 data-icon="inline-start" />
              Delete All
            </Button>
          </>
        }
        badge={unreadCount > 0 && <Badge>{unreadCount} new</Badge>}
        title="Notifications"
      />

      <Tabs onValueChange={setActiveTab} value={activeTab}>
        <TabsList>
          <TabsTrigger value="all">
            <Inbox />
            All ({notifications.length})
          </TabsTrigger>
          <TabsTrigger value="archived">
            <ArchiveIcon />
            Archived ({archivedNotifications.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent className="mt-2" value="all">
          {renderList(notifications, false)}
        </TabsContent>
        <TabsContent className="mt-2" value="archived">
          {renderList(archivedNotifications, true)}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        action="Delete All"
        description="All notifications, archived ones included, will be deleted. This cannot be undone."
        onConfirm={deleteAll}
        onOpenChange={setConfirmingDelete}
        open={isConfirmingDelete}
        title="Delete All Notifications"
      />
    </Page>
  );
}

export const Route = createFileRoute("/(platform)/notifications")({
  component: NotificationsPage,
});
