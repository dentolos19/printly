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
import { useLiveNotifications } from "#/hooks/use-live-notifications";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import type { Notification } from "#/lib/server/notification";

export const Route = createFileRoute("/(platform)/notifications")({
  component: NotificationsPage,
  head: () => pageHead("Notifications"),
});

function NotificationsPage() {
  const { api } = useServer();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [archivedNotifications, setArchivedNotifications] = useState<Notification[]>([]);
  const [activeTab, setActiveTab] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isConfirmingDelete, setConfirmingDelete] = useState(false);
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const fetchNotifications = useCallback(async () => {
    try {
      setNotifications(await api.notification.getNotifications({ limit: 100 }));
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    }
  }, [api.notification]);

  const fetchArchived = useCallback(async () => {
    try {
      const data = await api.notification.getNotifications({ includeArchived: true, limit: 100 });
      setArchivedNotifications(data.filter((n) => n.isArchived));
    } catch (error) {
      console.error("Failed to fetch archived notifications:", error);
    }
  }, [api.notification]);

  const markAsRead = async (id: string) => {
    try {
      await api.notification.markRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch (error) {
      console.error("Failed to mark as read:", error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.notification.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (error) {
      console.error("Failed to mark all as read:", error);
    }
  };

  const archiveNotification = async (id: string) => {
    try {
      await api.notification.archive(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      await fetchArchived();
    } catch (error) {
      console.error("Failed to archive:", error);
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      await api.notification.delete(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setArchivedNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (error) {
      console.error("Failed to delete:", error);
    }
  };

  const deleteAll = async () => {
    try {
      await api.notification.deleteAll();
      setNotifications([]);
      setArchivedNotifications([]);
    } catch (error) {
      console.error("Failed to delete all:", error);
    }
  };

  const openNotification = async (notification: Notification) => {
    if (!notification.isRead) await markAsRead(notification.id);
    if (notification.actionUrl) window.location.href = notification.actionUrl;
  };

  // Loads the lists, then catches what the live connection missed
  useEffect(() => {
    void Promise.all([fetchNotifications(), fetchArchived()]).finally(() => setIsLoading(false));
    const pollInterval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(pollInterval);
  }, [fetchArchived, fetchNotifications]);

  useLiveNotifications((notification) => setNotifications((prev) => [notification, ...prev]));

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([fetchNotifications(), fetchArchived()]);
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
            onOpen={() => openNotification(notification)}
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
