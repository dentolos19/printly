import * as signalR from "@microsoft/signalr";
import { createFileRoute } from "@tanstack/react-router";
import { Archive, ArchiveIcon, Bell, CheckCheck, Inbox, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { ConfirmDialog } from "#/components/confirm-dialog";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { ScrollArea } from "#/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { API_URL } from "#/environment";
import { useAuth } from "#/lib/providers/auth";
import { getNotificationIcon, type RealTimeNotification } from "#/lib/server/notification";

interface Notification {
  id: string;
  type: string;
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
    fetchNotifications(false);
    fetchNotifications(true);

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

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isConfirmingDelete, setConfirmingDelete] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([fetchNotifications(false), fetchNotifications(true)]);
    setIsRefreshing(false);
  };

  const renderNotification = (notification: Notification, showArchive = true) => (
    <div
      className={`cursor-pointer rounded-lg border p-4 transition-colors hover:bg-accent ${
        !notification.isRead ? "border-blue-200 bg-blue-50 dark:bg-blue-950" : ""
      }`}
      key={notification.id}
      onClick={() => handleNotificationClick(notification)}
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 text-3xl">{getNotificationIcon(notification.type)}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-medium">{notification.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{notification.message}</p>
              <p className="mt-2 text-xs text-muted-foreground">{formatTime(notification.createdAt)}</p>
            </div>
            {!notification.isRead && (
              <Badge className="flex-shrink-0" variant="default">
                New
              </Badge>
            )}
          </div>
        </div>
        <div className="flex flex-shrink-0 gap-2">
          {showArchive && (
            <Button
              onClick={(e) => {
                e.stopPropagation();
                archiveNotification(notification.id);
              }}
              aria-label="Archive"
              size="icon"
              variant="ghost"
            >
              <Archive className="size-4" />
            </Button>
          )}
          <Button
            onClick={(e) => {
              e.stopPropagation();
              deleteNotification(notification.id);
            }}
            aria-label="Delete"
            size="icon"
            variant="ghost"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="container mx-auto max-w-4xl p-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2">
              <Bell className="size-5" />
              <h1>Notifications</h1>
              {unreadCount > 0 && <Badge variant="destructive">{unreadCount}</Badge>}
            </CardTitle>
            <div className="flex flex-wrap gap-2">
              <Button disabled={isRefreshing} onClick={handleRefresh} size="sm" variant="outline">
                <RefreshCw className={`mr-2 size-4 ${isRefreshing ? "animate-spin" : ""}`} />
                Refresh
              </Button>
              {unreadCount > 0 && (
                <Button onClick={markAllAsRead} size="sm" variant="outline">
                  <CheckCheck className="mr-2 size-4" />
                  Mark All Read
                </Button>
              )}
              <Button
                disabled={notifications.length + archivedNotifications.length === 0}
                onClick={() => setConfirmingDelete(true)}
                size="sm"
                variant="outline"
              >
                <Trash2 className="mr-2 size-4" />
                Delete All
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs onValueChange={setActiveTab} value={activeTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="all">
                <Inbox className="mr-2 size-4" />
                All ({notifications.length})
              </TabsTrigger>
              <TabsTrigger value="archived">
                <ArchiveIcon className="mr-2 size-4" />
                Archived ({archivedNotifications.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent className="mt-4" value="all">
              <ScrollArea className="h-[600px]">
                <div className="space-y-3">
                  {notifications.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                      <Bell className="mb-4 size-16 opacity-50" />
                      <p>No notifications</p>
                    </div>
                  ) : (
                    notifications.map((notification) => renderNotification(notification, true))
                  )}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent className="mt-4" value="archived">
              <ScrollArea className="h-[600px]">
                <div className="space-y-3">
                  {archivedNotifications.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                      <ArchiveIcon className="mb-4 size-16 opacity-50" />
                      <p>No archived notifications</p>
                    </div>
                  ) : (
                    archivedNotifications.map((notification) => renderNotification(notification, false))
                  )}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <ConfirmDialog
        action="Delete All"
        description="All notifications, archived ones included, will be deleted. This cannot be undone."
        onConfirm={deleteAll}
        onOpenChange={setConfirmingDelete}
        open={isConfirmingDelete}
        title="Delete All Notifications"
      />
    </div>
  );
}

export const Route = createFileRoute("/(platform)/notifications")({
  component: NotificationsPage,
});
