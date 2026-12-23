import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { useServer } from "#/lib/providers/server";
import type { BlockedUserResponse, MutedUserResponse } from "#/lib/server/community";

export function ManagedUsersCard() {
  const { api } = useServer();

  const [mutedUsers, setMutedUsers] = useState<MutedUserResponse[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUserResponse[]>([]);
  const [loadingMuted, setLoadingMuted] = useState(false);
  const [loadingBlocked, setLoadingBlocked] = useState(false);
  const [activeTab, setActiveTab] = useState("muted");

  const loadMuted = useCallback(async () => {
    setLoadingMuted(true);
    try {
      const res = await api.community.getMutedUsers();
      setMutedUsers(res.users);
    } catch {
      // silently fail
    } finally {
      setLoadingMuted(false);
    }
  }, [api.community]);

  const loadBlocked = useCallback(async () => {
    setLoadingBlocked(true);
    try {
      const res = await api.community.getBlockedUsers();
      setBlockedUsers(res.users);
    } catch {
      // silently fail
    } finally {
      setLoadingBlocked(false);
    }
  }, [api.community]);

  useEffect(() => {
    if (activeTab === "muted") {
      loadMuted();
    } else {
      loadBlocked();
    }
  }, [activeTab, loadMuted, loadBlocked]);

  const extractUsername = (name: string) => {
    if (name.includes("@")) return name.split("@")[0];
    return name;
  };

  const handleUnmute = async (userId: string) => {
    try {
      await api.community.unmuteUser(userId);
      toast.success("User unmuted");
      setMutedUsers((prev) => prev.filter((u) => u.userId !== userId));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to unmute user");
    }
  };

  const handleUnblock = async (userId: string) => {
    try {
      await api.community.unblockUser(userId);
      toast.success("User unblocked");
      setBlockedUsers((prev) => prev.filter((u) => u.userId !== userId));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to unblock user");
    }
  };

  const renderUsers = (
    users: { userId: string; userName: string }[],
    loading: boolean,
    { action, empty, onAction }: { action: string; empty: string; onAction: (userId: string) => void },
  ) => {
    if (loading) return <Skeleton className="h-12" />;
    if (users.length === 0) return <p className="py-6 text-center text-muted-foreground">{empty}</p>;

    return (
      <ul className="-mx-2 flex flex-col">
        {users.map((user) => {
          const displayName = extractUsername(user.userName);
          return (
            <li className="flex items-center gap-3 px-2 py-2" key={user.userId}>
              <Link
                className="group flex min-w-0 flex-1 items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                params={{ userId: user.userId }}
                to="/user/$userId"
              >
                <Avatar className="size-9">
                  <AvatarFallback>{displayName.charAt(0).toUpperCase()}</AvatarFallback>
                </Avatar>
                <span className="truncate font-medium group-hover:underline">{displayName}</span>
              </Link>
              <Button onClick={() => onAction(user.userId)} size="sm" variant="outline">
                {action}
              </Button>
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Managed Users</h2>
        </CardTitle>
        <CardDescription>People you have muted or blocked. Only you can see this.</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs className="gap-4" onValueChange={setActiveTab} value={activeTab}>
          <TabsList>
            <TabsTrigger className="px-4" value="muted">
              Muted
              {mutedUsers.length > 0 && <span className="text-muted-foreground tabular-nums">{mutedUsers.length}</span>}
            </TabsTrigger>
            <TabsTrigger className="px-4" value="blocked">
              Blocked
              {blockedUsers.length > 0 && (
                <span className="text-muted-foreground tabular-nums">{blockedUsers.length}</span>
              )}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="muted">
            {renderUsers(mutedUsers, loadingMuted, {
              action: "Unmute",
              empty: "You haven't muted anyone.",
              onAction: handleUnmute,
            })}
          </TabsContent>
          <TabsContent value="blocked">
            {renderUsers(blockedUsers, loadingBlocked, {
              action: "Unblock",
              empty: "You haven't blocked anyone.",
              onAction: handleUnblock,
            })}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
