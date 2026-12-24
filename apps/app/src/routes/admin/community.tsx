import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  BanIcon,
  FlagIcon,
  ImageIcon,
  MessageCircleIcon,
  ThumbsUpIcon,
  UsersIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { EmptyRow, SearchField, TablePanel, TableSkeleton } from "#/components/data-table";
import { Page, PageHeader } from "#/components/page";
import { Pagination } from "#/components/pagination";
import { StatGroup } from "#/components/stat-card";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "#/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { Field, FieldLabel } from "#/components/ui/field";
import { Skeleton } from "#/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { Textarea } from "#/components/ui/textarea";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import type { AdminOverviewStatsResponse, AdminTrendingTagResponse, AdminUserResponse } from "#/lib/server/community";

export const Route = createFileRoute("/admin/community")({
  component: AdminCommunityPage,
  head: () => pageHead("Manage Community"),
});

function AdminCommunityPage() {
  const { api } = useServer();
  const [stats, setStats] = useState<AdminOverviewStatsResponse | null>(null);
  const [trendingTags, setTrendingTags] = useState<AdminTrendingTagResponse[]>([]);
  const [users, setUsers] = useState<AdminUserResponse[]>([]);
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingTags, setLoadingTags] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userSearch, setUserSearch] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [userTotalPages, setUserTotalPages] = useState(1);

  // Ban dialog
  const [banDialogOpen, setBanDialogOpen] = useState(false);
  const [banTarget, setBanTarget] = useState<AdminUserResponse | null>(null);
  const [banReason, setBanReason] = useState("");
  const [banning, setBanning] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const data = await api.community.getAdminOverviewStats();
      setStats(data);
    } catch (error) {
      toast.error("Failed to load community stats");
      console.error(error);
    } finally {
      setLoadingStats(false);
    }
  }, [api.community]);

  const loadTrendingTags = useCallback(async () => {
    try {
      const data = await api.community.getAdminTrendingTags(10);
      setTrendingTags(data);
    } catch (error) {
      console.error("Failed to load trending tags:", error);
    } finally {
      setLoadingTags(false);
    }
  }, [api.community]);

  const loadUsers = useCallback(async () => {
    try {
      const data = await api.community.getAdminUsers({
        page: userPage,
        pageSize: 10,
        search: userSearch.trim() || undefined,
      });
      setUsers(data.users);
      setUserTotalPages(data.totalPages);
    } catch (error) {
      console.error("Failed to load users:", error);
    } finally {
      setLoadingUsers(false);
    }
  }, [api.community, userPage, userSearch]);

  useEffect(() => {
    loadStats();
    loadTrendingTags();
  }, [loadStats, loadTrendingTags]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleBan = async () => {
    if (!banTarget || !banReason.trim()) return;
    setBanning(true);
    try {
      await api.community.banUser(banTarget.id, banReason.trim());
      toast.success(`User ${banTarget.userName} has been banned`);
      setBanDialogOpen(false);
      setBanTarget(null);
      setBanReason("");
      loadUsers();
      loadStats();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to ban user");
    } finally {
      setBanning(false);
    }
  };

  const handleUnban = async (user: AdminUserResponse) => {
    try {
      await api.community.unbanUser(user.id);
      toast.success(`User ${user.userName} has been unbanned`);
      loadUsers();
      loadStats();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to unban user");
    }
  };

  const count = (value?: number) => (value ?? 0).toLocaleString();
  const tags = trendingTags.filter((tag) => tag.postCount > 0);
  const mostPosts = Math.max(...tags.map((tag) => tag.postCount), 1);

  return (
    <Page>
      <PageHeader description="Members, posts, and moderation" title="Community" />

      <StatGroup
        loading={loadingStats}
        stats={[
          {
            icon: UsersIcon,
            label: "Users",
            note: `${count(stats?.newUsersToday)} new today`,
            value: count(stats?.totalUsers),
          },
          {
            icon: ImageIcon,
            label: "Posts",
            note: `${count(stats?.postsToday)} new today`,
            value: count(stats?.totalPosts),
          },
          { icon: MessageCircleIcon, label: "Comments", value: count(stats?.totalComments) },
          { icon: ThumbsUpIcon, label: "Reactions", value: count(stats?.totalReactions) },
          {
            href: "/admin/reports",
            icon: FlagIcon,
            label: "Reports",
            note: `${count(stats?.pendingReports)} pending`,
            value: count(stats?.totalReports),
          },
          { icon: AlertTriangleIcon, label: "Flagged Posts", value: count(stats?.flaggedPosts) },
          { icon: BanIcon, label: "Banned Users", value: count(stats?.bannedUsers) },
        ]}
      />

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <section aria-labelledby="users-title" className="flex min-w-0 flex-col gap-3 xl:col-span-2">
          <h2 className="text-lg font-semibold" id="users-title">
            Users
          </h2>
          <TablePanel
            footer={
              userTotalPages > 1 && (
                <Pagination onPageChange={setUserPage} page={userPage} totalPages={userTotalPages} />
              )
            }
            toolbar={
              <SearchField
                label="Search by name or email address"
                onChange={(value) => {
                  setUserSearch(value);
                  setUserPage(1);
                }}
                value={userSearch}
              />
            }
          >
            {loadingUsers ? (
              <TableSkeleton columns={5} rows={5} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead className="text-right max-md:hidden">Posts</TableHead>
                    <TableHead className="text-right max-md:hidden">Reports</TableHead>
                    <TableHead className="max-sm:hidden">Status</TableHead>
                    <TableHead className="max-lg:hidden">Joined</TableHead>
                    <TableHead>
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.length === 0 && <EmptyRow columns={6}>No users match this search.</EmptyRow>}
                  {users.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="max-w-52 sm:max-w-64">
                        <Link
                          className="block truncate rounded-sm font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                          params={{ userId: user.id }}
                          to="/user/$userId"
                        >
                          {user.userName}
                        </Link>
                        <span className="text-xs text-muted-foreground sm:hidden">
                          {user.isBanned ? "Banned" : "Active"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums max-md:hidden">{user.postCount}</TableCell>
                      <TableCell className="text-right tabular-nums max-md:hidden">{user.reportCount}</TableCell>
                      <TableCell className="max-sm:hidden">
                        <Badge variant={user.isBanned ? "destructive" : "secondary"}>
                          {user.isBanned ? "Banned" : "Active"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground max-lg:hidden">
                        {new Date(user.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        {user.isBanned ? (
                          <Button onClick={() => handleUnban(user)} size="sm" variant="outline">
                            Unban
                          </Button>
                        ) : (
                          <Button
                            onClick={() => {
                              setBanTarget(user);
                              setBanReason("");
                              setBanDialogOpen(true);
                            }}
                            size="sm"
                            variant="outline"
                          >
                            Ban
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </TablePanel>
        </section>

        <Card className="xl:mt-10">
          <CardHeader>
            <CardTitle>
              <h2>Popular Tags</h2>
            </CardTitle>
            <CardDescription>By number of public posts</CardDescription>
          </CardHeader>
          <CardContent>
            {loadingTags ? (
              <Skeleton className="h-64 w-full" />
            ) : tags.length === 0 ? (
              <p className="py-12 text-center text-muted-foreground">No tags yet.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {tags.map((tag) => (
                  <li className="flex flex-col gap-1.5" key={tag.name}>
                    <div className="flex justify-between gap-4">
                      <Link
                        className="min-w-0 truncate rounded-sm outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                        params={{ tag: tag.name }}
                        to="/community/tags/$tag"
                      >
                        #{tag.name}
                      </Link>
                      <span className="font-medium tabular-nums">{tag.postCount}</span>
                    </div>
                    <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${(tag.postCount / mostPosts) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog onOpenChange={setBanDialogOpen} open={banDialogOpen}>
        <DialogContent>
          <form
            className="contents"
            onSubmit={(event) => {
              event.preventDefault();
              handleBan();
            }}
          >
            <DialogHeader>
              <DialogTitle>Ban This User?</DialogTitle>
              <DialogDescription>
                {banTarget?.userName} will be signed out everywhere and cannot sign in until you unban them.
              </DialogDescription>
            </DialogHeader>
            <Field>
              <FieldLabel htmlFor="ban-reason">Reason</FieldLabel>
              <Textarea
                id="ban-reason"
                maxLength={1000}
                onChange={(e) => setBanReason(e.target.value)}
                required
                rows={3}
                value={banReason}
              />
            </Field>
            <DialogFooter>
              <Button onClick={() => setBanDialogOpen(false)} type="button" variant="outline">
                Cancel
              </Button>
              <Button disabled={!banReason.trim() || banning} type="submit" variant="destructive">
                {banning ? "Banning…" : "Ban User"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
