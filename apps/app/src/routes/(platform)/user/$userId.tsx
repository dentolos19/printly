import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  BanIcon,
  CheckIcon,
  ClockIcon,
  EyeIcon,
  EyeOffIcon,
  FlagIcon,
  HeartIcon,
  LockIcon,
  MessageCircleIcon,
  MoreHorizontalIcon,
  SettingsIcon,
  Share2Icon,
  UserCheckIcon,
  UserPlusIcon,
  UserXIcon,
  XIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Page } from "#/components/page";
import { StatGroup } from "#/components/stat-card";
import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import { Button } from "#/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "#/components/ui/empty";
import { Skeleton } from "#/components/ui/skeleton";
import { useAuth } from "#/lib/providers/auth";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import {
  type FollowStatusResponse,
  type PostSummaryResponse,
  type ProfileStatsResponse,
  type ReactionType,
  ReportType,
} from "#/lib/server/community";
import { EmptyState } from "#/routes/(platform)/community/-components/empty-state";
import { PostDetailDialog } from "#/routes/(platform)/community/-components/post-detail-dialog";
import { PostGrid } from "#/routes/(platform)/community/-components/post-grid";
import { ReportDialog } from "#/routes/(platform)/community/-components/report-dialog";
import { FollowListDialog } from "#/routes/(platform)/user/-components/follow-list-dialog";
import { ManagedUsersCard } from "#/routes/(platform)/user/-components/managed-users-card";

function UserProfilePage() {
  const { api } = useServer();
  const { claims } = useAuth();
  const navigate = useNavigate();
  const userId = Route.useParams().userId;

  const [userPosts, setUserPosts] = useState<PostSummaryResponse[]>([]);
  const [pinnedPosts, setPinnedPosts] = useState<PostSummaryResponse[]>([]);
  const [followStatus, setFollowStatus] = useState<FollowStatusResponse | null>(null);
  const [profileStats, setProfileStats] = useState<ProfileStatsResponse | null>(null);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [requestActionLoading, setRequestActionLoading] = useState(false);
  const [requestDismissed, setRequestDismissed] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [postDetailOpen, setPostDetailOpen] = useState(false);
  const [followListOpen, setFollowListOpen] = useState(false);
  const [followListTab, setFollowListTab] = useState<"followers" | "following">("followers");

  const loadUserData = useCallback(async () => {
    try {
      const [posts, status, counts, stats] = await Promise.all([
        api.community.getUserPosts(userId),
        api.community.getFollowStatus(userId),
        api.community.getFollowCounts(userId),
        api.community.getProfileStats(userId),
      ]);
      setUserPosts(posts);
      setFollowStatus(status);
      setFollowing(status.isFollowing);
      setFollowerCount(counts.followerCount);
      setFollowingCount(counts.followingCount);
      setProfileStats(stats);

      // Load pinned posts, block status, and mute status for non-own profiles
      if (claims?.id !== userId) {
        const [pinned, blockStatus, muteList] = await Promise.all([
          api.community.getPinnedPosts(userId).catch(() => []),
          api.community.getBlockStatus(userId).catch(() => ({ isBlocked: false, isBlockedBy: false })),
          api.community.getMutedUsers().catch(() => ({ users: [] })),
        ]);
        setPinnedPosts(pinned);
        setIsBlocked(blockStatus.isBlocked);
        setIsMuted(muteList.users.some((u) => u.userId === userId));
      } else {
        const pinned = await api.community.getPinnedPosts(userId).catch(() => []);
        setPinnedPosts(pinned);
      }
    } catch {
      // The page says so when it has no profile to show, and a failed refresh keeps the one it has
    } finally {
      setLoading(false);
    }
  }, [userId, api.community, claims?.id]);

  useEffect(() => {
    setLoading(true);
    setProfileStats(null);
    setRequestDismissed(false);
    loadUserData();
  }, [loadUserData]);

  const handleFollow = async () => {
    try {
      if (following) {
        await api.community.unfollow(userId);
        setFollowing(false);
      } else if (followStatus?.hasPendingRequest) {
        // Cancel pending request
        await api.community.unfollow(userId);
      } else {
        await api.community.follow(userId);
        // For private profiles, this creates a request rather than instant follow
        if (!followStatus?.isPrivate) {
          setFollowing(true);
        }
      }
      await loadUserData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update follow status");
    }
  };

  const handleMute = async () => {
    try {
      if (isMuted) {
        await api.community.unmuteUser(userId);
        setIsMuted(false);
        toast.success("User unmuted");
      } else {
        await api.community.muteUser(userId);
        setIsMuted(true);
        toast.success("User muted");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update mute status");
    }
  };

  const handleBlock = async () => {
    try {
      if (isBlocked) {
        await api.community.unblockUser(userId);
        setIsBlocked(false);
        toast.success("User unblocked");
      } else {
        await api.community.blockUser(userId);
        setIsBlocked(true);
        toast.success("User blocked");
      }
      await loadUserData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update block status");
    }
  };

  const handleTagClick = (tag: string) => {
    navigate({ to: "/community/tags/$tag", params: { tag } });
  };

  if (loading) {
    return (
      <Page aria-busy width="medium">
        <div className="flex items-center gap-4 sm:gap-6">
          <Skeleton className="size-20 shrink-0 rounded-full sm:size-28" />
          <div className="flex flex-col gap-3">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-10 w-56" />
          </div>
        </div>
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </Page>
    );
  }

  if (!profileStats) {
    return (
      <Page width="medium">
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UserXIcon />
            </EmptyMedia>
            <EmptyTitle>
              <h1>Profile Unavailable</h1>
            </EmptyTitle>
            <EmptyDescription>This account does not exist, or it could not be loaded.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row justify-center gap-2">
            <Button
              onClick={() => {
                setLoading(true);
                loadUserData();
              }}
              variant="outline"
            >
              Try Again
            </Button>
            <Button asChild>
              <Link to="/community/search">Find Users</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </Page>
    );
  }

  const isOwnProfile = claims?.id === userId;
  const username = profileStats.name;
  const isPrivateAndNotFollowing = followStatus?.isPrivate && !isOwnProfile && !following;

  return (
    <Page width="medium">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-1 basis-72 items-center gap-4 sm:gap-6">
          <Avatar className="size-20 sm:size-28">
            <AvatarFallback className="text-3xl">{username.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight wrap-anywhere md:text-3xl">{username}</h1>
              {followStatus?.isPrivate && (
                <LockIcon aria-label="Private Account" className="size-5 shrink-0 text-muted-foreground" />
              )}
            </div>
            <div className="-mx-2 flex flex-wrap items-center text-sm">
              <span className="px-2 py-1">
                <b className="font-semibold tabular-nums">{userPosts.length}</b>{" "}
                <span className="text-muted-foreground">Posts</span>
              </span>
              {(
                [
                  { count: followerCount, label: "Followers", tab: "followers" },
                  { count: followingCount, label: "Following", tab: "following" },
                ] as const
              ).map(({ count, label, tab }) => (
                <Button
                  className="h-8 gap-1 px-2"
                  key={tab}
                  onClick={() => {
                    setFollowListTab(tab);
                    setFollowListOpen(true);
                  }}
                  variant="ghost"
                >
                  <b className="font-semibold tabular-nums">{count}</b>
                  <span className="font-normal text-muted-foreground">{label}</span>
                </Button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isOwnProfile && (
            <Button onClick={() => navigate({ to: "/user/settings" })} variant="outline">
              <SettingsIcon data-icon="inline-start" />
              Settings
            </Button>
          )}
          {!isOwnProfile && (
            <>
              <Button
                onClick={handleFollow}

                variant={following || followStatus?.hasPendingRequest ? "outline" : "default"}
              >
                {following ? (
                  <>
                    <CheckIcon data-icon="inline-start" />
                    Following
                  </>
                ) : followStatus?.hasPendingRequest ? (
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
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button aria-label="More Actions" size="icon" variant="outline">
                    <MoreHorizontalIcon />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleMute}>
                    {isMuted ? (
                      <>
                        <EyeIcon />
                        Unmute
                      </>
                    ) : (
                      <>
                        <EyeOffIcon />
                        Mute
                      </>
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setReportOpen(true)}>
                    <FlagIcon />
                    Report
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive" onClick={handleBlock}>
                    {isBlocked ? (
                      <>
                        <UserXIcon />
                        Unblock
                      </>
                    ) : (
                      <>
                        <BanIcon />
                        Block
                      </>
                    )}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
        </div>
      </header>

      {/* Follow Request Banner */}
      {followStatus?.incomingRequestId && !requestDismissed && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted p-3 pl-4">
          <p className="text-sm">
            <span className="font-semibold">{username}</span> has requested to follow you
          </p>
          <div className="flex items-center gap-2">
            <Button
              disabled={requestActionLoading}
              onClick={async () => {
                setRequestActionLoading(true);
                try {
                  await api.community.approveFollowRequest(followStatus.incomingRequestId!);
                  toast.success("Follow request approved");
                  await loadUserData();
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Failed to approve request");
                } finally {
                  setRequestActionLoading(false);
                }
              }}
              size="sm"
            >
              <UserCheckIcon data-icon="inline-start" />
              Accept
            </Button>
            <Button
              disabled={requestActionLoading}
              onClick={async () => {
                setRequestActionLoading(true);
                try {
                  await api.community.rejectFollowRequest(followStatus.incomingRequestId!);
                  toast.success("Follow request declined");
                  await loadUserData();
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Failed to decline request");
                } finally {
                  setRequestActionLoading(false);
                }
              }}
              size="sm"
              variant="outline"
            >
              Decline
            </Button>
            <Button aria-label="Dismiss" onClick={() => setRequestDismissed(true)} size="icon-sm" variant="ghost">
              <XIcon />
            </Button>
          </div>
        </div>
      )}

      {!isPrivateAndNotFollowing && (
        <StatGroup
          stats={[
            { icon: HeartIcon, label: "Reactions", value: profileStats.totalLikesReceived },
            { icon: MessageCircleIcon, label: "Comments", value: profileStats.totalCommentsReceived },
            { icon: Share2Icon, label: "Shares", value: profileStats.totalSharesReceived },
          ]}
        />
      )}

      {/* Pinned Posts */}
      {pinnedPosts.length > 0 && !isPrivateAndNotFollowing && (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Pinned Posts</h2>
          <PostGrid
            currentUserId={claims?.id}
            emptyTitle="No pinned posts"
            onBookmark={async (postId: string) => {
              try {
                await api.community.toggleBookmark(postId);
                loadUserData();
              } catch {
                toast.error("Failed to update bookmark");
              }
            }}
            onComment={(postId: string) => {
              setSelectedPostId(postId);
              setPostDetailOpen(true);
            }}
            onReact={async (postId: string, reaction: ReactionType | null) => {
              try {
                if (reaction === null) {
                  await api.community.deleteReaction(postId);
                } else {
                  await api.community.createOrUpdateReaction({ postId, reactionType: reaction });
                }
                loadUserData();
              } catch {
                toast.error("Failed to update reaction");
              }
            }}
            onTagClick={handleTagClick}
            posts={pinnedPosts}
          />
        </section>
      )}

      {/* All Posts */}
      {followStatus?.isPrivate && !isOwnProfile && !following ? (
        <EmptyState
          description="Follow this account to see its posts."
          icon={LockIcon}
          title="This Account Is Private"
        />
      ) : userPosts.length > 0 ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Posts</h2>
          <PostGrid
            currentUserId={claims?.id}
            emptyTitle="No posts yet"
            onBookmark={async (postId: string) => {
              try {
                await api.community.toggleBookmark(postId);
                loadUserData();
              } catch {
                toast.error("Failed to update bookmark");
              }
            }}
            onComment={(postId: string) => {
              setSelectedPostId(postId);
              setPostDetailOpen(true);
            }}
            onReact={async (postId: string, reaction: ReactionType | null) => {
              try {
                if (reaction === null) {
                  await api.community.deleteReaction(postId);
                } else {
                  await api.community.createOrUpdateReaction({ postId, reactionType: reaction });
                }
                loadUserData();
              } catch {
                toast.error("Failed to update reaction");
              }
            }}
            onTagClick={handleTagClick}
            posts={userPosts}
          />
        </section>
      ) : (
        <EmptyState title="No Posts Yet" />
      )}

      {isOwnProfile && <ManagedUsersCard />}

      <PostDetailDialog
        onOpenChange={setPostDetailOpen}
        onPostUpdated={loadUserData}
        onTagClick={handleTagClick}
        open={postDetailOpen}
        postId={selectedPostId}
      />

      <ReportDialog id={userId} onOpenChange={setReportOpen} open={reportOpen} type={ReportType.User} />

      <FollowListDialog
        defaultTab={followListTab}
        followerCount={followerCount}
        followingCount={followingCount}
        onOpenChange={setFollowListOpen}
        open={followListOpen}
        userId={userId}
      />
    </Page>
  );
}

export const Route = createFileRoute("/(platform)/user/$userId")({
  component: UserProfilePage,
  head: () => pageHead("User Profile"),
});
