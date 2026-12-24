import type { ServerFetch } from "#/lib/types";

import { jsonRequest, send, sendForJson, toQuery } from "./request";

export enum PostVisibility {
  Visible = 0,
  Hidden = 1,
  Deleted = 2,
}

export enum PostStatus {
  Published = 0,
  Draft = 1,
  Archived = 2,
}

export enum ReactionType {
  Like = 0,
  Love = 1,
  Wow = 2,
}

export enum ReportType {
  Post = 0,
  Comment = 1,
  User = 2,
}

export enum ReportStatus {
  Pending = 0,
  Reviewed = 1,
  Resolved = 2,
  Dismissed = 3,
}

export enum ReportReason {
  Spam = 0,
  Harassment = 1,
  HateSpeech = 2,
  Violence = 3,
  Nudity = 4,
  FalseInformation = 5,
  Copyright = 6,
  Other = 7,
}

export const ReactionTypeEmojis: Record<ReactionType, string> = {
  [ReactionType.Like]: "👍",
  [ReactionType.Love]: "❤️",
  [ReactionType.Wow]: "😮",
};

export const ReactionTypeLabels: Record<ReactionType, string> = {
  [ReactionType.Like]: "Like",
  [ReactionType.Love]: "Love",
  [ReactionType.Wow]: "Wow",
};

export const ReportReasonLabels: Record<ReportReason, string> = {
  [ReportReason.Spam]: "Spam",
  [ReportReason.Harassment]: "Harassment",
  [ReportReason.HateSpeech]: "Hate Speech",
  [ReportReason.Violence]: "Violence",
  [ReportReason.Nudity]: "Nudity",
  [ReportReason.FalseInformation]: "False Information",
  [ReportReason.Copyright]: "Copyright",
  [ReportReason.Other]: "Other",
};

export const ReportStatusLabels: Record<ReportStatus, string> = {
  [ReportStatus.Pending]: "Pending",
  [ReportStatus.Reviewed]: "Reviewed",
  [ReportStatus.Resolved]: "Resolved",
  [ReportStatus.Dismissed]: "Dismissed",
};

export const ReportTypeLabels: Record<ReportType, string> = {
  [ReportType.Post]: "Post",
  [ReportType.Comment]: "Comment",
  [ReportType.User]: "User",
};

export type PostSummaryResponse = {
  id: string;
  authorId: string;
  authorName: string;
  caption: string;
  photoId: string;
  photoUrl: string;
  postStatus: PostStatus;
  commentCount: number;
  reactionCount: number;
  isBookmarked: boolean;
  userReaction: ReactionType | null;
  createdAt: string;
  tags: string[];
  shareCount: number;
  viewCount: number;
  isNsfw: boolean;
  contentWarning: string | null;
};

export type PostResponse = {
  id: string;
  authorId: string;
  authorName: string;
  caption: string;
  photoId: string;
  photoUrl: string;
  visibility: PostVisibility;
  postStatus: PostStatus;
  commentCount: number;
  reactionCount: number;
  bookmarkCount: number;
  createdAt: string;
  updatedAt: string;
};

export type ReactionSummary = {
  reactionType: ReactionType;
  count: number;
};

export type PostCommentResponse = {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  content: string;
  parentId: string | null;
  replyCount: number;
  createdAt: string;
  updatedAt: string;
  reactionCount: number;
  userReaction: ReactionType | null;
};

export type PostDetailResponse = {
  id: string;
  authorId: string;
  authorName: string;
  caption: string;
  photoId: string;
  photoUrl: string;
  visibility: PostVisibility;
  postStatus: PostStatus;
  comments: PostCommentResponse[];
  reactions: ReactionSummary[];
  isBookmarked: boolean;
  userReaction: ReactionType | null;
  createdAt: string;
  updatedAt: string;
  tags: string[];
  shareCount: number;
  viewCount: number;
  isNsfw: boolean;
  contentWarning: string | null;
};

export type PostFeedResponse = {
  posts: PostSummaryResponse[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type PostReactionResponse = {
  id: string;
  postId: string;
  userId: string;
  userName: string;
  reactionType: ReactionType;
  createdAt: string;
};

export type BookmarkedPostResponse = {
  id: string;
  createdAt: string;
  post: PostSummaryResponse;
};

export type BookmarkToggleResponse = {
  isBookmarked: boolean;
  message: string;
};

export type CommunityStatsResponse = {
  totalPosts: number;
  totalComments: number;
  totalReactions: number;
  totalUsers: number;
  topReactionTypes: ReactionSummary[];
};

export type CreatePostDto = {
  caption: string;
  photoId: string;
  postStatus: PostStatus;
  tags?: string[];
  isNsfw?: boolean;
  contentWarning?: string;
};

export type UpdatePostDto = {
  caption?: string;
  photoId?: string;
  postStatus?: PostStatus;
  tags?: string[];
  isNsfw?: boolean;
  contentWarning?: string;
};

export type CreateCommentDto = {
  postId: string;
  content: string;
  parentId?: string;
};

export type CreateReactionDto = {
  postId: string;
  reactionType: ReactionType;
};

export type GenerateCaptionRequest = {
  photoId: string;
  prompt?: string;
};

export type GenerateCaptionResponse = {
  caption: string;
};

export type PostFeedQuery = {
  page?: number;
  pageSize?: number;
  searchTerm?: string;
};

export type FollowUserResponse = {
  userId: string;
  userName: string;
  followedAt: string;
};

export type FollowListResponse = {
  users: FollowUserResponse[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type FollowStatusResponse = {
  isFollowing: boolean;
  isFollowedBy: boolean;
  hasPendingRequest: boolean;
  isPrivate: boolean;
  incomingRequestId: string | null;
};

export type FollowCountsResponse = {
  followerCount: number;
  followingCount: number;
};

export type FollowListQuery = {
  page?: number;
  pageSize?: number;
};

export type CreateReportDto = {
  reportType: ReportType;
  postId?: string;
  commentId?: string;
  reportedUserId?: string;
  reason: ReportReason;
  description?: string;
};

/** Names the one item a report is about. The server refuses IDs that do not belong together. */
export function reportTarget(type: ReportType, id: string) {
  if (type === ReportType.Post) return { postId: id, reportType: type };
  if (type === ReportType.Comment) return { commentId: id, reportType: type };
  return { reportType: type, reportedUserId: id };
}

export type ReportResponse = {
  id: string;
  reporterId: string;
  reporterName: string;
  reportType: ReportType;
  postId: string | null;
  commentId: string | null;
  reportedUserId: string | null;
  reason: ReportReason;
  description: string | null;
  status: ReportStatus;
  createdAt: string;
};

export type AdminReportResponse = {
  id: string;
  reporterId: string;
  reporterName: string;
  reportType: ReportType;
  postId: string | null;
  commentId: string | null;
  reportedUserId: string | null;
  reportedUserName: string | null;
  reportedUserEmail: string | null;
  reportedContent: string | null;
  isDeleted: boolean;
  reason: ReportReason;
  description: string | null;
  status: ReportStatus;
  adminNotes: string | null;
  reviewedById: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

export type UpdateReportStatusDto = {
  status: ReportStatus;
  adminNotes?: string;
};

export type ReportListQuery = {
  page?: number;
  pageSize?: number;
  status?: ReportStatus;
  type?: ReportType;
};

export type ReportListResponse = {
  reports: AdminReportResponse[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type BlockedUserResponse = {
  userId: string;
  userName: string;
  blockedAt: string;
};

export type BlockListResponse = {
  users: BlockedUserResponse[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type BlockStatusResponse = {
  isBlocked: boolean;
  isBlockedBy: boolean;
};

export type CommentReactionResponse = {
  id: string;
  commentId: string;
  userId: string;
  userName: string;
  reactionType: ReactionType;
  createdAt: string;
};

export type PostShareResponse = {
  id: string;
  postId: string;
  userId: string;
  userName: string;
  createdAt: string;
};

export type MutedUserResponse = {
  userId: string;
  userName: string;
  mutedAt: string;
};

export type MuteListResponse = {
  users: MutedUserResponse[];
  totalCount: number;
};

export type ProfileStatsResponse = {
  name: string;
  totalPosts: number;
  totalLikesReceived: number;
  totalCommentsReceived: number;
  totalSharesReceived: number;
  followerCount: number;
  followingCount: number;
};

export type AdminOverviewStatsResponse = {
  totalUsers: number;
  totalPosts: number;
  totalComments: number;
  totalReactions: number;
  totalReports: number;
  pendingReports: number;
  postsToday: number;
  newUsersToday: number;
  flaggedPosts: number;
  bannedUsers: number;
};

export type AdminTrendingTagResponse = {
  name: string;
  postCount: number;
};

export type AdminUserResponse = {
  id: string;
  userName: string;
  followerCount: number;
  postCount: number;
  reportCount: number;
  isBanned: boolean;
  createdAt: string;
};

export type AdminUserListResponse = {
  users: AdminUserResponse[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type UserSearchResponse = {
  id: string;
  userName: string;
  followerCount: number;
  isFollowedByMe: boolean | null;
  isPrivate: boolean;
  hasPendingRequest: boolean;
};

export function updateFollowState(user: UserSearchResponse, isFollowing: boolean, hasPendingRequest: boolean) {
  const following = !isFollowing && !hasPendingRequest;
  return {
    ...user,
    isFollowedByMe: following && !user.isPrivate,
    hasPendingRequest: following && user.isPrivate,
  };
}

export type PagedUserSearchResponse = {
  items: UserSearchResponse[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export default function initCommunityController(fetch: ServerFetch) {
  return {
    getPosts: (query: PostFeedQuery): Promise<PostFeedResponse> =>
      sendForJson(fetch(`/community/posts${toQuery(query)}`), "Failed to fetch posts"),

    getPost: (id: string): Promise<PostDetailResponse> =>
      sendForJson(fetch(`/community/posts/${id}`), "Failed to fetch post"),

    getMyPosts: (): Promise<PostSummaryResponse[]> =>
      sendForJson(fetch("/community/posts/my"), "Failed to fetch your posts"),

    createPost: (data: CreatePostDto): Promise<PostResponse> =>
      sendForJson(fetch("/community/posts", jsonRequest("POST", data)), "Failed to create post"),

    updatePost: (id: string, data: UpdatePostDto): Promise<PostResponse> =>
      sendForJson(fetch(`/community/posts/${id}`, jsonRequest("PUT", data)), "Failed to update post"),

    deletePost: async (id: string): Promise<void> => {
      await send(fetch(`/community/posts/${id}`, { method: "DELETE" }), "Failed to delete post");
    },

    getUserPosts: (authorId: string): Promise<PostSummaryResponse[]> =>
      sendForJson(fetch(`/community/users/${authorId}/posts`), "Failed to fetch user posts"),

    getStats: (): Promise<CommunityStatsResponse> => sendForJson(fetch("/community/stats"), "Failed to fetch stats"),

    generateCaption: (request: GenerateCaptionRequest): Promise<GenerateCaptionResponse> =>
      sendForJson(
        fetch("/community/posts/generate-caption", jsonRequest("POST", request)),
        "Failed to generate caption",
      ),

    getReplies: (commentId: string): Promise<PostCommentResponse[]> =>
      sendForJson(fetch(`/community/comments/${commentId}/replies`), "Failed to fetch replies"),

    createComment: (data: CreateCommentDto): Promise<PostCommentResponse> =>
      sendForJson(fetch("/community/comments", jsonRequest("POST", data)), "Failed to create comment"),

    deleteComment: async (id: string): Promise<void> => {
      await send(fetch(`/community/comments/${id}`, { method: "DELETE" }), "Failed to delete comment");
    },

    deleteCommentAsAdmin: async (id: string): Promise<void> => {
      await send(fetch(`/community/admin/comments/${id}`, { method: "DELETE" }), "Failed to delete comment");
    },

    reactToComment: (commentId: string, reactionType: ReactionType): Promise<CommentReactionResponse> =>
      sendForJson(
        fetch(`/community/comments/${commentId}/reactions`, jsonRequest("POST", { reactionType })),
        "Failed to react to comment",
      ),

    removeCommentReaction: async (commentId: string): Promise<void> => {
      await send(
        fetch(`/community/comments/${commentId}/reactions`, { method: "DELETE" }),
        "Failed to remove comment reaction",
      );
    },

    createOrUpdateReaction: (data: CreateReactionDto): Promise<PostReactionResponse> =>
      sendForJson(fetch("/community/reactions", jsonRequest("POST", data)), "Failed to add reaction"),

    deleteReaction: async (postId: string): Promise<void> => {
      await send(fetch(`/community/posts/${postId}/reactions`, { method: "DELETE" }), "Failed to remove reaction");
    },

    getBookmarks: (): Promise<BookmarkedPostResponse[]> =>
      sendForJson(fetch("/community/bookmarks"), "Failed to fetch bookmarks"),

    toggleBookmark: (postId: string): Promise<BookmarkToggleResponse> =>
      sendForJson(fetch(`/community/bookmarks/${postId}/toggle`, { method: "POST" }), "Failed to toggle bookmark"),

    getTrendingPosts: (page: number, pageSize: number): Promise<PostFeedResponse> =>
      sendForJson(fetch(`/community/posts/trending${toQuery({ page, pageSize })}`), "Failed to fetch trending posts"),

    getPostsByTag: (tag: string, page: number, pageSize: number): Promise<PostFeedResponse> =>
      sendForJson(
        fetch(`/community/tags/${encodeURIComponent(tag)}/posts${toQuery({ page, pageSize })}`),
        "Failed to fetch posts by tag",
      ),

    getExploreFeed: (page: number, pageSize: number): Promise<PostFeedResponse> =>
      sendForJson(fetch(`/community/posts/explore${toQuery({ page, pageSize })}`), "Failed to fetch explore feed"),

    sharePost: (postId: string): Promise<PostShareResponse> =>
      sendForJson(fetch(`/community/posts/${postId}/share`, { method: "POST" }), "Failed to share post"),

    getPinnedPosts: (userId: string): Promise<PostSummaryResponse[]> =>
      sendForJson(fetch(`/community/users/${userId}/posts/pinned`), "Failed to fetch pinned posts"),

    muteUser: async (userId: string): Promise<void> => {
      await send(fetch(`/community/mute/${userId}`, { method: "POST" }), "Failed to mute user");
    },

    unmuteUser: async (userId: string): Promise<void> => {
      await send(fetch(`/community/mute/${userId}`, { method: "DELETE" }), "Failed to unmute user");
    },

    getMutedUsers: (): Promise<MuteListResponse> =>
      sendForJson(fetch("/community/mute/list"), "Failed to fetch muted users"),

    searchUsers: (query: string, page: number, pageSize: number): Promise<PagedUserSearchResponse> =>
      sendForJson(fetch(`/community/users/search${toQuery({ q: query, page, pageSize })}`), "Failed to search users"),

    getSuggestedUsers: (count: number): Promise<UserSearchResponse[]> =>
      sendForJson(fetch(`/community/users/suggested?limit=${count}`), "Failed to fetch suggested users"),

    approveFollowRequest: async (requestId: string): Promise<void> => {
      await send(
        fetch(`/community/follow/requests/${requestId}/approve`, { method: "POST" }),
        "Failed to approve follow request",
      );
    },

    rejectFollowRequest: async (requestId: string): Promise<void> => {
      await send(
        fetch(`/community/follow/requests/${requestId}/reject`, { method: "POST" }),
        "Failed to reject follow request",
      );
    },

    recordPostView: async (postId: string): Promise<void> => {
      await send(fetch(`/community/posts/${postId}/view`, { method: "POST" }), "Failed to record post view");
    },

    getProfileStats: (userId: string): Promise<ProfileStatsResponse> =>
      sendForJson(fetch(`/community/users/${userId}/stats`), "Failed to fetch profile stats"),

    getAdminOverviewStats: (): Promise<AdminOverviewStatsResponse> =>
      sendForJson(fetch("/community/admin/stats/overview"), "Failed to fetch admin stats"),

    getAdminTrendingTags: (count: number): Promise<AdminTrendingTagResponse[]> =>
      sendForJson(fetch(`/community/admin/stats/trending-tags?limit=${count}`), "Failed to fetch trending tags"),

    getAdminUsers: (query: { page?: number; pageSize?: number; search?: string }): Promise<AdminUserListResponse> =>
      sendForJson(fetch(`/community/admin/users${toQuery(query)}`), "Failed to fetch users"),

    banUser: async (userId: string, reason: string): Promise<void> => {
      await send(fetch(`/community/admin/users/${userId}/ban`, jsonRequest("PUT", { reason })), "Failed to ban user");
    },

    unbanUser: async (userId: string): Promise<void> => {
      await send(fetch(`/community/admin/users/${userId}/ban`, { method: "DELETE" }), "Failed to unban user");
    },

    follow: async (userId: string): Promise<void> => {
      await send(fetch(`/community/follow/${userId}`, { method: "POST" }), "Failed to follow user");
    },

    unfollow: async (userId: string): Promise<void> => {
      await send(fetch(`/community/follow/${userId}`, { method: "DELETE" }), "Failed to unfollow user");
    },

    getFollowStatus: (userId: string): Promise<FollowStatusResponse> =>
      sendForJson(fetch(`/community/follow/${userId}/status`), "Failed to get follow status"),

    getFollowers: (userId: string, query: FollowListQuery): Promise<FollowListResponse> =>
      sendForJson(fetch(`/community/follow/${userId}/followers${toQuery(query)}`), "Failed to fetch followers"),

    getFollowing: (userId: string, query: FollowListQuery): Promise<FollowListResponse> =>
      sendForJson(fetch(`/community/follow/${userId}/following${toQuery(query)}`), "Failed to fetch following"),

    getFollowCounts: (userId: string): Promise<FollowCountsResponse> =>
      sendForJson(fetch(`/community/follow/${userId}/counts`), "Failed to fetch follow counts"),

    createReport: (data: CreateReportDto): Promise<ReportResponse> =>
      sendForJson(fetch("/community/reports", jsonRequest("POST", data)), "Failed to create report"),

    getAllReports: (query: ReportListQuery): Promise<ReportListResponse> =>
      sendForJson(fetch(`/community/admin/reports${toQuery(query)}`), "Failed to fetch reports"),

    updateReportStatus: (id: string, data: UpdateReportStatusDto): Promise<AdminReportResponse> =>
      sendForJson(fetch(`/community/admin/reports/${id}`, jsonRequest("PUT", data)), "Failed to update report status"),

    blockUser: async (userId: string): Promise<void> => {
      await send(fetch(`/community/block/${userId}`, { method: "POST" }), "Failed to block user");
    },

    unblockUser: async (userId: string): Promise<void> => {
      await send(fetch(`/community/block/${userId}`, { method: "DELETE" }), "Failed to unblock user");
    },

    getBlockStatus: (userId: string): Promise<BlockStatusResponse> =>
      sendForJson(fetch(`/community/block/${userId}/status`), "Failed to get block status"),

    getBlockedUsers: (): Promise<BlockListResponse> =>
      sendForJson(fetch("/community/block/list"), "Failed to fetch blocked users"),
  };
}
