import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckIcon, ClockIcon, LockIcon, SearchIcon, UserPlusIcon, UsersIcon, XIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Page, PageHeader } from "#/components/page";
import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import { Button } from "#/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "#/components/ui/empty";
import { Input } from "#/components/ui/input";
import { Skeleton } from "#/components/ui/skeleton";
import { useDebounce } from "#/hooks/use-debounce";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import { updateFollowState, type UserSearchResponse } from "#/lib/server/community";

function UserSearchPage() {
  const { api } = useServer();

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 300);
  const [users, setUsers] = useState<UserSearchResponse[]>([]);
  const [suggested, setSuggested] = useState<UserSearchResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [suggestedLoading, setSuggestedLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});

  // Load suggested users on mount
  useEffect(() => {
    const loadSuggested = async () => {
      setSuggestedLoading(true);
      try {
        const data = await api.community.getSuggestedUsers(10);
        setSuggested(Array.isArray(data) ? data : []);
      } catch {
        // ignore
      } finally {
        setSuggestedLoading(false);
      }
    };
    loadSuggested();
  }, [api.community]);

  // Search users when query changes
  const searchUsers = useCallback(async () => {
    if (!debouncedQuery.trim()) {
      setUsers([]);
      return;
    }
    setLoading(true);
    try {
      const data = await api.community.searchUsers(debouncedQuery, page, 20);
      setUsers(data.items ?? []);
      setTotalPages(data.totalPages ?? 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to search users");
    } finally {
      setLoading(false);
    }
  }, [api.community, debouncedQuery, page]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery]);

  useEffect(() => {
    searchUsers();
  }, [searchUsers]);

  const handleFollow = async (userId: string, isFollowing: boolean, hasPendingRequest: boolean) => {
    setActionLoading((prev) => ({ ...prev, [userId]: true }));
    try {
      if (isFollowing || hasPendingRequest) {
        await api.community.unfollow(userId);
        toast.success(isFollowing ? "Unfollowed" : "Request cancelled");
      } else {
        await api.community.follow(userId);
        toast.success("Follow updated");
      }
      // Refresh lists
      if (debouncedQuery.trim()) {
        await searchUsers();
      }
      // Update suggested list locally
      setSuggested((prev) =>
        prev.map((u) => (u.id === userId ? updateFollowState(u, isFollowing, hasPendingRequest) : u)),
      );
      setUsers((prev) => prev.map((u) => (u.id === userId ? updateFollowState(u, isFollowing, hasPendingRequest) : u)));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update follow");
    } finally {
      setActionLoading((prev) => ({ ...prev, [userId]: false }));
    }
  };

  const extractUsername = (name: string) => {
    if (name.includes("@")) return name.split("@")[0];
    return name;
  };

  const renderUserCard = (user: UserSearchResponse) => {
    const isFollowing = user.isFollowedByMe ?? false;
    const hasPending = user.hasPendingRequest ?? false;
    const isPrivate = user.isPrivate ?? false;

    return (
      <li className="flex items-center gap-4 p-4" key={user.id}>
        <Link
          className="group flex min-w-0 flex-1 items-center gap-4 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          params={{ userId: user.id }}
          to="/user/$userId"
        >
          <Avatar className="size-10">
            <AvatarFallback>{extractUsername(user.userName).charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          <span className="flex min-w-0 flex-col">
            <span className="flex items-center gap-2">
              <span className="truncate font-semibold group-hover:underline">{extractUsername(user.userName)}</span>
              {isPrivate && (
                <LockIcon aria-label="Private Account" className="size-3.5 shrink-0 text-muted-foreground" />
              )}
            </span>
            <span className="text-sm text-muted-foreground">
              {user.followerCount} {user.followerCount === 1 ? "follower" : "followers"}
            </span>
          </span>
        </Link>
        <Button
          disabled={actionLoading[user.id]}
          onClick={() => handleFollow(user.id, isFollowing, hasPending)}
          size="sm"
          variant={isFollowing || hasPending ? "outline" : "default"}
        >
          {isFollowing ? (
            <>
              <CheckIcon data-icon="inline-start" />
              Following
            </>
          ) : hasPending ? (
            <>
              <ClockIcon data-icon="inline-start" />
              Requested
            </>
          ) : (
            <>
              <UserPlusIcon data-icon="inline-start" />
              Follow
            </>
          )}
        </Button>
      </li>
    );
  };

  const hasSearchQuery = debouncedQuery.trim().length > 0;

  return (
    <Page width="narrow">
      <PageHeader description="Search for people to follow." title="Find Users" />

      {/* Search Input */}
      <div className="relative">
        <SearchIcon aria-hidden className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Search by Username"
          className="pr-10 pl-9"
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by username…"
          value={query}
        />
        {query && (
          <Button
            aria-label="Clear"
            className="absolute top-1/2 right-1 -translate-y-1/2"
            onClick={() => setQuery("")}
            size="icon-xs"
            variant="ghost"
          >
            <XIcon />
          </Button>
        )}
      </div>

      {/* Search Results */}
      {hasSearchQuery && (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Search Results</h2>
          {loading ? (
            <ListSkeleton />
          ) : users.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <UsersIcon />
                </EmptyMedia>
                <EmptyTitle>No Users Found</EmptyTitle>
                <EmptyDescription>Nobody matches &quot;{debouncedQuery}&quot;.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              <ul className={listStyle}>{users.map(renderUserCard)}</ul>
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-4">
                  <Button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} size="sm" variant="outline">
                    Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    size="sm"
                    variant="outline"
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Suggested Users (shown when not searching) */}
      {!hasSearchQuery && (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Suggested Users</h2>
          {suggestedLoading ? (
            <ListSkeleton />
          ) : suggested.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <UsersIcon />
                </EmptyMedia>
                <EmptyTitle>No Suggestions Right Now</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className={listStyle}>{suggested.map(renderUserCard)}</ul>
          )}
        </div>
      )}
    </Page>
  );
}

const listStyle = "flex flex-col divide-y overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10";

function ListSkeleton() {
  return (
    <div aria-busy className={listStyle}>
      {[...Array(4)].map((_, i) => (
        <div className="flex items-center gap-4 p-4" key={i}>
          <Skeleton className="size-10 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-8 w-24" />
        </div>
      ))}
    </div>
  );
}

export const Route = createFileRoute("/(platform)/community/search")({
  component: UserSearchPage,
  head: () => pageHead("Find Users"),
});
