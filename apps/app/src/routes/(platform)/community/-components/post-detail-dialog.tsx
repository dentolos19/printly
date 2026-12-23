import { Link } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  ArchiveIcon,
  BookmarkIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CornerDownRightIcon,
  EyeIcon,
  MessageCircleIcon,
  MoreHorizontalIcon,
  SendIcon,
  Share2Icon,
  TrashIcon,
  XIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "#/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { Input } from "#/components/ui/input";
import { Spinner } from "#/components/ui/spinner";
import { useAuth } from "#/lib/providers/auth";
import { useServer } from "#/lib/providers/server";
import {
  type PostCommentResponse,
  type PostDetailResponse,
  PostStatus,
  type ReactionType,
  ReactionTypeEmojis,
  ReactionTypeLabels,
} from "#/lib/server/community";
import { cn } from "#/lib/utils";

interface PostDetailDialogProps {
  postId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPostUpdated: () => void;
  onTagClick?: (tag: string) => void;
}

export function PostDetailDialog({ postId, open, onOpenChange, onPostUpdated, onTagClick }: PostDetailDialogProps) {
  const { api } = useServer();
  const { claims } = useAuth();
  const [post, setPost] = useState<PostDetailResponse | null>(null);
  const [comments, setComments] = useState<PostCommentResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [nsfwRevealed, setNsfwRevealed] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyParentId, setReplyParentId] = useState<string | null>(null);
  const [replyTargetName, setReplyTargetName] = useState("");
  const [replyContent, setReplyContent] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [expandedReplies, setExpandedReplies] = useState<Record<string, PostCommentResponse[]>>({});
  const [loadingReplies, setLoadingReplies] = useState<Record<string, boolean>>({});
  const replyInputRef = useRef<HTMLInputElement>(null);

  const loadPost = useCallback(async () => {
    if (!postId) return;
    setLoading(true);
    try {
      const data = await api.community.getPost(postId);
      setPost(data);
      setComments(data.comments);
      // Record a view
      api.community.recordPostView(postId).catch(() => {});
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load post");
    } finally {
      setLoading(false);
    }
  }, [api.community, postId]);

  useEffect(() => {
    if (open && postId) {
      setNsfwRevealed(false);
      loadPost();
    }
  }, [open, postId, loadPost]);

  const handleAddComment = async () => {
    if (!postId || !newComment.trim()) return;
    setSubmitting(true);
    try {
      const comment = await api.community.createComment({
        postId,
        content: newComment.trim(),
      });
      setComments((prev) => [comment, ...prev]);
      setNewComment("");
      onPostUpdated();
      toast.success("Comment added");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to add comment");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await api.community.deleteComment(commentId);
      // Check if it's a top-level comment — if so, remove its replies too
      const isTopLevel = comments.some((c) => c.id === commentId && !c.parentId);
      if (isTopLevel) {
        setExpandedReplies((prev) => {
          const updated = { ...prev };
          delete updated[commentId];
          return updated;
        });
      } else {
        // It's a reply — remove from expanded replies
        setExpandedReplies((prev) => {
          const updated = { ...prev };
          for (const key of Object.keys(updated)) {
            updated[key] = updated[key].filter((r) => r.id !== commentId);
          }
          return updated;
        });
      }
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      onPostUpdated();
      toast.success("Comment deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete comment");
    }
  };

  const handleReplyClick = (commentId: string, authorName: string, threadParentId?: string) => {
    const targetThread = threadParentId || commentId;
    if (replyingTo === targetThread && replyTargetName === authorName) {
      setReplyingTo(null);
      setReplyParentId(null);
      setReplyTargetName("");
      setReplyContent("");
      return;
    }
    setReplyingTo(targetThread);
    setReplyParentId(commentId);
    setReplyTargetName(authorName);
    setReplyContent("");
    setTimeout(() => replyInputRef.current?.focus(), 50);
  };

  const handleSubmitReply = async (threadParentId: string) => {
    if (!postId || !replyContent.trim() || !replyParentId) return;
    setReplySubmitting(true);
    try {
      const reply = await api.community.createComment({
        postId,
        content: replyContent.trim(),
        parentId: replyParentId,
      });
      // Add to expanded replies under the thread parent
      setExpandedReplies((prev) => ({
        ...prev,
        [threadParentId]: [...(prev[threadParentId] || []), reply],
      }));
      // Update the top-level comment's reply count
      setComments((prev) => prev.map((c) => (c.id === threadParentId ? { ...c, replyCount: c.replyCount + 1 } : c)));
      setReplyContent("");
      setReplyingTo(null);
      setReplyParentId(null);
      setReplyTargetName("");
      onPostUpdated();
      toast.success("Reply added");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to add reply");
    } finally {
      setReplySubmitting(false);
    }
  };

  const toggleReplies = async (commentId: string) => {
    if (expandedReplies[commentId]) {
      setExpandedReplies((prev) => {
        const updated = { ...prev };
        delete updated[commentId];
        return updated;
      });
      return;
    }
    setLoadingReplies((prev) => ({ ...prev, [commentId]: true }));
    try {
      const replies = await api.community.getReplies(commentId);
      setExpandedReplies((prev) => ({ ...prev, [commentId]: replies }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load replies");
    } finally {
      setLoadingReplies((prev) => ({ ...prev, [commentId]: false }));
    }
  };

  const handleReact = async (reaction: ReactionType | null) => {
    if (!postId || !post) return;
    try {
      if (reaction === null) {
        await api.community.deleteReaction(postId);
      } else {
        await api.community.createOrUpdateReaction({ postId, reactionType: reaction });
      }
      await loadPost();
      onPostUpdated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update reaction");
    }
  };

  const handleCommentReact = async (
    commentId: string,
    currentReaction: ReactionType | null,
    reaction: ReactionType,
  ) => {
    try {
      if (currentReaction === reaction) {
        await api.community.removeCommentReaction(commentId);
      } else {
        await api.community.reactToComment(commentId, reaction);
      }
      await loadPost();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update reaction");
    }
  };

  const handleBookmark = async () => {
    if (!postId || !post) return;
    try {
      await api.community.toggleBookmark(postId);
      setPost((prev) => (prev ? { ...prev, isBookmarked: !prev.isBookmarked } : null));
      onPostUpdated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update bookmark");
    }
  };

  const handleShare = async () => {
    if (!postId) return;
    try {
      await api.community.sharePost(postId);
      toast.success("Post shared!");
      await loadPost();
      onPostUpdated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to share post");
    }
  };

  const handleToggleArchive = async () => {
    if (!postId || !post) return;
    try {
      const newStatus = post.postStatus === PostStatus.Archived ? PostStatus.Published : PostStatus.Archived;
      await api.community.updatePost(postId, { postStatus: newStatus });
      toast.success(newStatus === PostStatus.Archived ? "Post archived" : "Post published");
      onOpenChange(false);
      onPostUpdated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update post");
    }
  };

  const handleDelete = async () => {
    if (!postId) return;
    try {
      await api.community.deletePost(postId);
      toast.success("Post deleted");
      onOpenChange(false);
      onPostUpdated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete post");
    }
  };

  const truncateUsername = (name: string) => {
    if (name.includes("@")) {
      return name.split("@")[0];
    }
    return name;
  };

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <DialogTitle className="sr-only">Loading Post</DialogTitle>
            <Spinner className="size-6" />
          </div>
        ) : post ? (
          <>
            <DialogHeader>
              <div className="flex items-center gap-3 pr-8 text-left">
                <Link params={{ userId: post.authorId }} to="/user/$userId">
                  <Avatar className="h-10 w-10 cursor-pointer transition-opacity hover:opacity-80">
                    <AvatarFallback>{post.authorName.charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                </Link>
                <div className="flex-1">
                  <Link params={{ userId: post.authorId }} to="/user/$userId">
                    <DialogTitle className="cursor-pointer hover:underline">
                      {truncateUsername(post.authorName)}
                    </DialogTitle>
                  </Link>
                  <DialogDescription>
                    {new Date(post.createdAt).toLocaleDateString("en-US", {
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </DialogDescription>
                </div>
                {post.isNsfw && <Badge variant="destructive">NSFW</Badge>}
                {claims?.id === post.authorId && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button aria-label="More Actions" size="icon-sm" variant="ghost">
                        <MoreHorizontalIcon />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={handleToggleArchive}>
                        <ArchiveIcon />
                        {post.postStatus === PostStatus.Archived ? "Publish" : "Archive"}
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive" onClick={handleDelete}>
                        <TrashIcon />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </DialogHeader>

            <div className="flex flex-col gap-4">
              {/* Photo with NSFW overlay */}
              {post.photoUrl && (
                <div className="relative flex max-h-[60dvh] min-h-48 w-full overflow-hidden rounded-lg bg-muted">
                  <img
                    alt={
                      post.caption
                        ? `Post: ${post.caption.slice(0, 100)}`
                        : `Post by ${truncateUsername(post.authorName)}`
                    }
                    className={cn(
                      "w-full object-contain",
                      (post.isNsfw || post.contentWarning) && !nsfwRevealed && "blur-xl",
                    )}
                    src={post.photoUrl}
                  />
                  {(post.isNsfw || post.contentWarning) && !nsfwRevealed && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60">
                      <AlertTriangleIcon className="size-8 text-white" />
                      <p className="text-sm font-medium text-white">{post.contentWarning || "Sensitive Content"}</p>
                      <Button onClick={() => setNsfwRevealed(true)} size="sm" variant="secondary">
                        Show Content
                      </Button>
                    </div>
                  )}
                </div>
              )}

              <p className="leading-relaxed wrap-anywhere">{post.caption}</p>

              {/* Tags */}
              {post.tags && post.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {post.tags.map((tag) => (
                    <Badge asChild className="cursor-pointer hover:bg-secondary/70" key={tag} variant="secondary">
                      <button onClick={() => onTagClick?.(tag)} type="button">
                        #{tag}
                      </button>
                    </Badge>
                  ))}
                </div>
              )}

              {/* Reactions + actions */}
              <div className="flex items-center gap-2 border-y py-3">
                <div className="flex gap-1">
                  {Object.entries(ReactionTypeEmojis).map(([type, emoji]) => (
                    <button
                      aria-label={ReactionTypeLabels[Number(type) as ReactionType]}
                      aria-pressed={post.userReaction === Number(type)}
                      className={cn(
                        "flex size-10 items-center justify-center rounded-full text-xl outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:size-11",
                        post.userReaction === Number(type) && "bg-muted ring-2 ring-primary",
                      )}
                      key={type}
                      onClick={() =>
                        handleReact(post.userReaction === Number(type) ? null : (Number(type) as ReactionType))
                      }
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <div className="flex-1" />
                <Button
                  aria-label={`Share, ${post.shareCount}`}
                  className="gap-1"
                  onClick={handleShare}
                  size="sm"
                  variant="ghost"
                >
                  <Share2Icon />
                  {post.shareCount > 0 && post.shareCount}
                </Button>
                {post.viewCount > 0 && (
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <EyeIcon className="h-3.5 w-3.5" />
                    {post.viewCount}
                  </span>
                )}
                <Button
                  aria-label="Bookmark"
                  aria-pressed={post.isBookmarked}
                  onClick={handleBookmark}
                  size="icon-sm"
                  variant="ghost"
                >
                  <BookmarkIcon className={cn(post.isBookmarked && "fill-current")} />
                </Button>
              </div>

              {/* Reaction summary */}
              {post.reactionSummaries && post.reactionSummaries.length > 0 && (
                <div className="flex gap-2">
                  {post.reactionSummaries.map((summary) => (
                    <Badge key={summary.reactionType} variant="secondary">
                      {ReactionTypeEmojis[summary.reactionType]} {summary.count}
                    </Badge>
                  ))}
                </div>
              )}

              {/* Comments */}
              <div className="flex flex-col gap-3">
                <h3 className="font-semibold">Comments ({comments.length})</h3>

                {/* Add comment */}
                <div className="flex gap-2">
                  <Input
                    onChange={(e) => setNewComment(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleAddComment()}
                    aria-label="Comment"
                    placeholder="Add a comment…"
                    value={newComment}
                  />
                  <Button aria-label="Send" disabled={submitting || !newComment.trim()} onClick={handleAddComment}>
                    {submitting ? <Spinner /> : <SendIcon />}
                  </Button>
                </div>

                {/* Comments list — only top-level */}
                <div className="flex flex-col gap-3">
                  {comments
                    .filter((c) => !c.parentId)
                    .map((comment) => (
                      <div className="space-y-1" key={comment.id}>
                        <div className="space-y-2 rounded-lg bg-muted p-3">
                          <div className="flex gap-3">
                            <Link params={{ userId: comment.authorId }} to="/user/$userId">
                              <Avatar className="h-8 w-8 cursor-pointer transition-opacity hover:opacity-80">
                                <AvatarFallback>{comment.authorName.charAt(0).toUpperCase()}</AvatarFallback>
                              </Avatar>
                            </Link>
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <Link params={{ userId: comment.authorId }} to="/user/$userId">
                                  <span className="cursor-pointer text-sm font-semibold hover:underline">
                                    {comment.authorName}
                                  </span>
                                </Link>
                                {comment.authorId === post.authorId && (
                                  <Badge className="bg-background" variant="outline">
                                    Owner
                                  </Badge>
                                )}
                                <span className="text-xs text-muted-foreground">
                                  {new Date(comment.createdAt).toLocaleDateString()}
                                </span>
                              </div>
                              <p className="text-sm">{comment.content}</p>
                            </div>
                            {claims?.id === comment.authorId && (
                              <Button
                                aria-label="Delete"
                                onClick={() => handleDeleteComment(comment.id)}
                                size="icon-sm"
                                variant="ghost"
                              >
                                <TrashIcon />
                              </Button>
                            )}
                          </div>
                          {/* Comment reaction bar + reply button */}
                          <div className="flex items-center gap-1 pl-11">
                            {Object.entries(ReactionTypeEmojis).map(([type, emoji]) => (
                              <button
                                aria-label={ReactionTypeLabels[Number(type) as ReactionType]}
                                aria-pressed={comment.userReaction === Number(type)}
                                className={cn(
                                  "flex size-7 items-center justify-center rounded-full text-sm outline-none hover:bg-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:size-10",
                                  comment.userReaction === Number(type) && "bg-primary/20 ring-1 ring-primary/50",
                                )}
                                key={type}
                                onClick={() =>
                                  handleCommentReact(comment.id, comment.userReaction, Number(type) as ReactionType)
                                }
                              >
                                {emoji}
                              </button>
                            ))}
                            {comment.reactionCount > 0 && (
                              <span className="ml-1 text-xs text-muted-foreground">{comment.reactionCount}</span>
                            )}
                            <button
                              className="flex min-h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-10"
                              onClick={() => handleReplyClick(comment.id, comment.authorName)}
                            >
                              <MessageCircleIcon className="h-3.5 w-3.5" />
                              Reply
                            </button>
                          </div>
                        </div>

                        {/* View replies toggle */}
                        {comment.replyCount > 0 && (
                          <button
                            className="ml-11 flex min-h-7 w-fit items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-10"
                            disabled={loadingReplies[comment.id]}
                            onClick={() => toggleReplies(comment.id)}
                          >
                            {loadingReplies[comment.id] ? (
                              <Spinner className="size-3" />
                            ) : expandedReplies[comment.id] ? (
                              <ChevronUpIcon className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDownIcon className="h-3.5 w-3.5" />
                            )}
                            {expandedReplies[comment.id]
                              ? "Hide Replies"
                              : `View ${comment.replyCount} ${comment.replyCount === 1 ? "Reply" : "Replies"}`}
                          </button>
                        )}

                        {/* Expanded replies */}
                        {expandedReplies[comment.id] && (
                          <div className="ml-8 space-y-2 border-l-2 pl-3">
                            {expandedReplies[comment.id].map((reply) => (
                              <div className="space-y-1.5 rounded-lg bg-muted/60 p-2.5" key={reply.id}>
                                <div className="flex gap-2.5">
                                  <Link params={{ userId: reply.authorId }} to="/user/$userId">
                                    <Avatar className="h-6 w-6 cursor-pointer transition-opacity hover:opacity-80">
                                      <AvatarFallback className="text-xs">
                                        {reply.authorName.charAt(0).toUpperCase()}
                                      </AvatarFallback>
                                    </Avatar>
                                  </Link>
                                  <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                      <Link params={{ userId: reply.authorId }} to="/user/$userId">
                                        <span className="cursor-pointer text-xs font-semibold hover:underline">
                                          {reply.authorName}
                                        </span>
                                      </Link>
                                      {reply.authorId === post.authorId && (
                                        <Badge className="bg-background" variant="outline">
                                          Owner
                                        </Badge>
                                      )}
                                      <span className="text-xs text-muted-foreground">
                                        {new Date(reply.createdAt).toLocaleDateString()}
                                      </span>
                                    </div>
                                    <p className="text-sm">{reply.content}</p>
                                  </div>
                                  {claims?.id === reply.authorId && (
                                    <Button
                                      aria-label="Delete"
                                      onClick={() => handleDeleteComment(reply.id)}
                                      size="icon-xs"
                                      variant="ghost"
                                    >
                                      <TrashIcon />
                                    </Button>
                                  )}
                                </div>
                                {/* Reply reaction bar + reply button */}
                                <div className="flex items-center gap-1 pl-8">
                                  {Object.entries(ReactionTypeEmojis).map(([type, emoji]) => (
                                    <button
                                      aria-label={ReactionTypeLabels[Number(type) as ReactionType]}
                                      aria-pressed={reply.userReaction === Number(type)}
                                      className={cn(
                                        "flex size-7 items-center justify-center rounded-full text-sm outline-none hover:bg-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:size-10",
                                        reply.userReaction === Number(type) && "bg-primary/20 ring-1 ring-primary/50",
                                      )}
                                      key={type}
                                      onClick={() =>
                                        handleCommentReact(reply.id, reply.userReaction, Number(type) as ReactionType)
                                      }
                                    >
                                      {emoji}
                                    </button>
                                  ))}
                                  {reply.reactionCount > 0 && (
                                    <span className="ml-1 text-xs text-muted-foreground">{reply.reactionCount}</span>
                                  )}
                                  <button
                                    className="flex min-h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-10"
                                    onClick={() => handleReplyClick(reply.id, reply.authorName, comment.id)}
                                  >
                                    <MessageCircleIcon className="h-3 w-3" />
                                    Reply
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Reply input */}
                        {replyingTo === comment.id && (
                          <div className="ml-8 flex items-center gap-2 pt-1">
                            <CornerDownRightIcon className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                            <Input
                              onChange={(e) => setReplyContent(e.target.value)}
                              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSubmitReply(comment.id)}
                              aria-label={`Reply to ${replyTargetName}`}
                              placeholder={`Reply to ${replyTargetName}…`}
                              ref={replyInputRef}
                              value={replyContent}
                            />
                            <Button
                              aria-label="Send"
                              disabled={replySubmitting || !replyContent.trim()}
                              onClick={() => handleSubmitReply(comment.id)}
                              size="icon"
                            >
                              {replySubmitting ? <Spinner /> : <SendIcon />}
                            </Button>
                            <Button
                              aria-label="Cancel Reply"
                              onClick={() => {
                                setReplyingTo(null);
                                setReplyParentId(null);
                                setReplyTargetName("");
                                setReplyContent("");
                              }}
                              size="icon"
                              variant="ghost"
                            >
                              <XIcon />
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
