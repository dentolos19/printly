import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  BanIcon,
  CheckIcon,
  ClockIcon,
  EyeIcon,
  EyeOffIcon,
  HeartIcon,
  Loader2,
  LockIcon,
  MessageCircleIcon,
  MoreHorizontalIcon,
  SettingsIcon,
  Share2Icon,
  UserCheckIcon,
  UserIcon,
  UserPlusIcon,
  UserXIcon,
  XIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { useAuth } from "#/lib/providers/auth";
import { useServer } from "#/lib/providers/server";
import type {
  FollowStatusResponse,
  PostSummaryResponse,
  ProfileStatsResponse,
  ReactionType,
} from "#/lib/server/community";
import { PostDetailDialog, PostGrid } from "#/routes/(platform)/community/-components";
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
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [postDetailOpen, setPostDetailOpen] = useState(false);
  const [followListOpen, setFollowListOpen] = useState(false);
  const [followListTab, setFollowListTab] = useState<"followers" | "following">("followers");

  const loadUserData = useCallback(async () => {
    setLoading(true);
    try {
      const [posts, status, counts, stats] = await Promise.all([
        api.community.getUserPosts(userId),
        api.community.getFollowStatus(userId),
        api.community.getFollowCounts(userId),
        api.community.getProfileStats(userId).catch(() => null),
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
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load user profile");
    } finally {
      setLoading(false);
    }
  }, [userId, api.community, claims?.id]);

  useEffect(() => {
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

  const extractUsername = (email: string) => {
    if (email.includes("@")) {
      return email.split("@")[0];
    }
    return email;
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const isOwnProfile = claims?.id === userId;
  const username = userPosts.length > 0 ? extractUsername(userPosts[0].authorName) : "User";
  const isPrivateAndNotFollowing = followStatus?.isPrivate && !isOwnProfile && !following;

  return (
    <div className="min-h-screen bg-background">
      {/* Profile Header */}
      <div className="border-b">
        <div className="container mx-auto max-w-4xl space-y-6 p-6">
          {/* Profile Info */}
          <div className="flex gap-8">
            {/* Avatar */}
            <div className="flex-shrink-0">
              <Avatar className="h-32 w-32 md:h-40 md:w-40">
                <AvatarFallback className="text-3xl">{username.charAt(0).toUpperCase()}</AvatarFallback>
              </Avatar>
            </div>

            {/* Profile Details */}
            <div className="flex flex-1 flex-col justify-between">
              <div>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <h1 className="text-2xl font-bold md:text-3xl">{username}</h1>
                    {followStatus?.isPrivate && (
                      <LockIcon aria-label="Private account" className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {isOwnProfile && (
                      <Button onClick={() => navigate({ to: "/user/settings" })} size="lg" variant="outline">
                        <SettingsIcon className="mr-2 h-4 w-4" />
                        Settings
                      </Button>
                    )}
                    {!isOwnProfile && (
                      <>
                        <Button
                          onClick={handleFollow}
                          size="lg"
                          variant={following || followStatus?.hasPendingRequest ? "outline" : "default"}
                        >
                          {following ? (
                            <>
                              <CheckIcon className="mr-2 h-4 w-4" />
                              Following
                            </>
                          ) : followStatus?.hasPendingRequest ? (
                            <>
                              <ClockIcon className="mr-2 h-4 w-4" />
                              Requested
                            </>
                          ) : (
                            <>
                              <UserPlusIcon className="mr-2 h-4 w-4" />
                              Follow
                            </>
                          )}
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button aria-label="More Actions" size="icon" variant="outline">
                              <MoreHorizontalIcon className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={handleMute}>
                              {isMuted ? (
                                <>
                                  <EyeIcon className="mr-2 h-4 w-4" />
                                  Unmute
                                </>
                              ) : (
                                <>
                                  <EyeOffIcon className="mr-2 h-4 w-4" />
                                  Mute
                                </>
                              )}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive" onClick={handleBlock}>
                              {isBlocked ? (
                                <>
                                  <UserXIcon className="mr-2 h-4 w-4" />
                                  Unblock
                                </>
                              ) : (
                                <>
                                  <BanIcon className="mr-2 h-4 w-4" />
                                  Block
                                </>
                              )}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Stats */}
              <div className="flex gap-8">
                <div className="flex flex-col">
                  <span className="text-xl font-bold md:text-2xl">{userPosts.length}</span>
                  <span className="text-sm text-muted-foreground">Posts</span>
                </div>
                <button
                  className="flex flex-col text-left transition-opacity hover:opacity-70"
                  onClick={() => {
                    setFollowListTab("followers");
                    setFollowListOpen(true);
                  }}
                >
                  <span className="text-xl font-bold md:text-2xl">{followerCount}</span>
                  <span className="text-sm text-muted-foreground">Followers</span>
                </button>
                <button
                  className="flex flex-col text-left transition-opacity hover:opacity-70"
                  onClick={() => {
                    setFollowListTab("following");
                    setFollowListOpen(true);
                  }}
                >
                  <span className="text-xl font-bold md:text-2xl">{followingCount}</span>
                  <span className="text-sm text-muted-foreground">Following</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Follow Request Banner */}
      {followStatus?.incomingRequestId && !requestDismissed && (
        <div className="border-b bg-blue-50 dark:bg-blue-950/30">
          <div className="container mx-auto flex max-w-4xl items-center gap-3 px-6 py-3">
            <UserPlusIcon className="h-5 w-5 flex-shrink-0 text-blue-600 dark:text-blue-400" />
            <p className="flex-1 text-sm font-medium">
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
                <UserCheckIcon className="mr-1.5 h-4 w-4" />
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
              <Button
                aria-label="Dismiss"
                className="h-7 w-7"
                onClick={() => setRequestDismissed(true)}
                size="icon"
                variant="ghost"
              >
                <XIcon className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="container mx-auto max-w-4xl space-y-6 p-6">
        {/* Profile Stats Card */}
        {profileStats && !isPrivateAndNotFollowing && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Profile Stats</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="flex items-center gap-2">
                  <EyeIcon className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-lg font-bold">{profileStats.totalViews}</p>
                    <p className="text-xs text-muted-foreground">Views</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <HeartIcon className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-lg font-bold">{profileStats.totalReactions}</p>
                    <p className="text-xs text-muted-foreground">Reactions</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <MessageCircleIcon className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-lg font-bold">{profileStats.totalComments}</p>
                    <p className="text-xs text-muted-foreground">Comments</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Share2Icon className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-lg font-bold">{profileStats.totalShares}</p>
                    <p className="text-xs text-muted-foreground">Shares</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Muted & Blocked Users (own profile only) */}
        {isOwnProfile && <ManagedUsersCard />}

        {/* Pinned Posts */}
        {pinnedPosts.length > 0 && !isPrivateAndNotFollowing && (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold">📌 Pinned Posts</h3>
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
          </div>
        )}

        {/* All Posts */}
        {followStatus?.isPrivate && !isOwnProfile && !following ? (
          <div className="flex flex-col items-center justify-center gap-4 py-16">
            <LockIcon className="h-16 w-16 text-muted-foreground" />
            <h3 className="text-xl font-semibold">This account is private</h3>
            <p className="text-center text-sm text-muted-foreground">Follow this account to see their posts.</p>
          </div>
        ) : userPosts.length > 0 ? (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold">Posts</h3>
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
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-4 py-12">
            <UserIcon className="h-12 w-12 text-muted-foreground" />
            <p className="text-lg text-muted-foreground">No posts yet</p>
          </div>
        )}
      </div>

      <PostDetailDialog
        onOpenChange={setPostDetailOpen}
        onPostUpdated={loadUserData}
        onTagClick={handleTagClick}
        open={postDetailOpen}
        postId={selectedPostId}
      />

      <FollowListDialog
        defaultTab={followListTab}
        followerCount={followerCount}
        followingCount={followingCount}
        onOpenChange={setFollowListOpen}
        open={followListOpen}
        userId={userId}
      />
    </div>
  );
}

export const Route = createFileRoute("/(platform)/user/$userId")({
  component: UserProfilePage,
});
