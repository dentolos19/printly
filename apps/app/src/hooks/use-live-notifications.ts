import { useEffect, useRef } from "react";

import { useAuth } from "#/lib/providers/auth";
import { createHubConnection } from "#/lib/server/hub";
import type { Notification } from "#/lib/server/notification";

/** Calls the function with each notification that arrives while someone is signed in. */
export function useLiveNotifications(onNotification: (notification: Notification) => void) {
  const { tokens } = useAuth();
  const accessToken = tokens?.accessToken;
  const onNotificationRef = useRef(onNotification);
  useEffect(() => {
    onNotificationRef.current = onNotification;
  }, [onNotification]);

  useEffect(() => {
    if (!accessToken) return;

    const connection = createHubConnection(accessToken);
    connection.on("ReceiveNotification", (notification: Omit<Notification, "isArchived" | "isRead">) => {
      onNotificationRef.current({ ...notification, isArchived: false, isRead: false });
    });
    const started = connection.start().catch((error) => {
      console.error("Failed to connect to notifications:", error);
    });

    return () => {
      void started.then(() => connection.stop());
    };
  }, [accessToken]);
}
