import { Link } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  ArchiveIcon,
  BookmarkIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  EyeIcon,
  FlagIcon,
  ImageOffIcon,
  MoreHorizontalIcon,
  SendIcon,
  Share2Icon,
  TrashIcon,
  XIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "#/components/confirm-dialog";
import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "#/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia } from "#/components/ui/empty";
import { Input } from "#/components/ui/input";
import { Skeleton } from "#/components/ui/skeleton";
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
  ReportType,
} from "#/lib/server/community";
import { cn } from "#/lib/utils";

import { CommentItem } from "./comment-item";
import { ReportDialog } from "./report-dialog";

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
  const [failed, setFailed] = useState(false);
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
  const [report, setReport] = useState<{ id: string; type: ReportType } | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [deleting, setDeleting] = useState<{ commentId?: string } | null>(null);
  const replyInputRef = useRef<HTMLInputElement>(null);
  const shownPostId = useRef<string | null>(null);

  /** Refreshes the post in place, so reacting to it does not blank the dialog. */
  const loadPost = useCallback(async () => {
    if (!postId) return;
    const data = await api.community.getPost(postId);
    // Another post may have been opened while this one was loading
    if (shownPostId.current !== postId) return;
    setPost(data);
    setComments(data.comments);
  }, [api.community, postId]);

  const openPost = useCallback(async () => {
    if (!postId) return;
    setFailed(false);
    try {
      await loadPost();
      api.community.recordPostView(postId).catch(() => {});
    } catch {
      if (shownPostId.current === postId) setFailed(true);
    }
  }, [api.community, loadPost, postId]);

  useEffect(() => {
    if (!open || !postId) return;
    shownPostId.current = postId;
    setPost(null);
    setComments([]);
    setExpandedReplies({});
    setNewComment("");
    setReplyingTo(null);
    setNsfwRevealed(false);
    openPost();
    return () => {
      shownPostId.current = null;
    };
  }, [open, postId, openPost]);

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
        // It's a reply — remove from expanded replies, and count one less on its thread
        const threadId = Object.keys(expandedReplies).find((id) => expandedReplies[id].some((r) => r.id === commentId));
        setComments((prev) => prev.map((c) => (c.id === threadId ? { ...c, replyCount: c.replyCount - 1 } : c)));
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
    threadId?: string,
  ) => {
    try {
      if (currentReaction === reaction) {
        await api.community.removeCommentReaction(commentId);
      } else {
        await api.community.reactToComment(commentId, reaction);
      }
      if (threadId) {
        // Replies are loaded apart from the post
        const replies = await api.community.getReplies(threadId);
        setExpandedReplies((prev) => ({ ...prev, [threadId]: replies }));
      } else {
        await loadPost();
      }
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

  const openReport = (type: ReportType, id: string) => {
    setReport({ id, type });
    setReportOpen(true);
  };

  const closeReply = () => {
    setReplyingTo(null);
    setReplyParentId(null);
    setReplyTargetName("");
    setReplyContent("");
  };

  const isMine = post !== null && claims?.id === post.authorId;
  const isCovered = post !== null && Boolean(post.isNsfw || post.contentWarning) && !nsfwRevealed;
  const threads = comments.filter((comment) => !comment.parentId);

  const renderComment = (comment: PostCommentResponse, threadId?: string) => (
    <CommentItem
      comment={comment}
      isMine={claims?.id === comment.authorId}
      isPostAuthor={comment.authorId === post?.authorId}
      onDelete={() => setDeleting({ commentId: comment.id })}
      onReact={(reaction) => handleCommentReact(comment.id, comment.userReaction ?? null, reaction, threadId)}
      onReply={() => handleReplyClick(comment.id, comment.authorName, threadId)}
      onReport={() => openReport(ReportType.Comment, comment.id)}
    />
  );

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent
        className={cn(
          "flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0",
          failed ? "sm:max-w-md" : "sm:max-w-xl",
          !failed && post?.photoUrl !== null && "md:h-[min(44rem,90dvh)] md:max-w-5xl",
        )}
      >
        {failed ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ImageOffIcon />
              </EmptyMedia>
              <DialogTitle className="text-lg">Post Unavailable</DialogTitle>
              <DialogDescription>It may have been removed or made private.</DialogDescription>
            </EmptyHeader>
            <EmptyContent className="flex-row justify-center gap-2">
              <Button onClick={openPost} variant="outline">
                Try Again
              </Button>
              <Button onClick={() => onOpenChange(false)}>Close</Button>
            </EmptyContent>
          </Empty>
        ) : !post ? (
          <div aria-busy className="md:grid md:flex-1 md:grid-cols-[minmax(0,1fr)_24rem]">
            <DialogTitle className="sr-only">Loading Post</DialogTitle>
            <DialogDescription className="sr-only">The post and its comments are loading.</DialogDescription>
            <Skeleton className="aspect-square rounded-none md:aspect-auto" />
            <div className="flex flex-col gap-4 p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-full" />
                <Skeleton className="h-4 w-32" />
              </div>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
        ) : (
          // Phones scroll everything together; wider screens keep the photo beside a scrolling conversation
          <div
            className={cn(
              "flex min-h-0 flex-1 flex-col overflow-y-auto",
              post.photoUrl &&
                "md:grid md:grid-cols-[minmax(0,1fr)_24rem] md:grid-rows-[minmax(0,1fr)] md:overflow-hidden",
            )}
          >
            {post.photoUrl && (
              <div className="relative order-2 flex shrink-0 items-center justify-center overflow-hidden bg-muted md:order-none">
                <img
                  alt={post.caption ? `Post: ${post.caption.slice(0, 100)}` : `Post by ${post.authorName}`}
                  className={cn("max-h-[60dvh] w-full object-contain md:h-full md:max-h-none", isCovered && "blur-xl")}
                  src={post.photoUrl}
                />
                {isCovered && (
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

            <div className={cn("contents", post.photoUrl && "md:flex md:min-h-0 md:flex-col md:border-l")}>
              <header className="order-1 flex shrink-0 items-center gap-3 p-4 pr-14 md:border-b">
                <Link
                  className="group flex min-w-0 flex-1 items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  params={{ userId: post.authorId }}
                  to="/user/$userId"
                >
                  <Avatar className="size-10">
                    <AvatarFallback>{post.authorName.charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <span className="flex min-w-0 flex-col gap-1">
                    <DialogTitle className="truncate font-semibold group-hover:underline">
                      {post.authorName}
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                      {new Date(post.createdAt).toLocaleDateString("en-US", {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </DialogDescription>
                  </span>
                </Link>
                {post.isNsfw && <Badge variant="destructive">NSFW</Badge>}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button aria-label="More Actions" size="icon-sm" variant="ghost">
                      <MoreHorizontalIcon />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {isMine ? (
                      <>
                        <DropdownMenuItem onClick={handleToggleArchive}>
                          <ArchiveIcon />
                          {post.postStatus === PostStatus.Archived ? "Publish" : "Archive"}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setDeleting({})} variant="destructive">
                          <TrashIcon />
                          Delete
                        </DropdownMenuItem>
                      </>
                    ) : (
                      <DropdownMenuItem onClick={() => openReport(ReportType.Post, post.id)}>
                        <FlagIcon />
                        Report
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </header>

              <div className="order-3 flex shrink-0 flex-col gap-4 p-4 md:min-h-0 md:flex-1 md:shrink md:overflow-y-auto">
                <p className="text-base leading-relaxed wrap-anywhere">{post.caption}</p>

                {post.tags && post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pointer-coarse:gap-3">
                    {post.tags.map((tag) => (
                      <Badge asChild className="cursor-pointer hover:bg-secondary/70" key={tag} variant="secondary">
                        <button onClick={() => onTagClick?.(tag)} type="button">
                          #{tag}
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}

                <div className="-mx-1.5 flex items-center">
                  {Object.entries(ReactionTypeEmojis).map(([key, emoji]) => {
                    const type = Number(key) as ReactionType;
                    const isChosen = post.userReaction === type;
                    const count = post.reactions.find((summary) => summary.reactionType === type)?.count ?? 0;
                    return (
                      <button
                        aria-label={`${ReactionTypeLabels[type]}, ${count}`}
                        aria-pressed={isChosen}
                        className={cn(
                          "flex h-9 min-w-9 items-center justify-center gap-1 rounded-full px-2 text-lg outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:h-11 pointer-coarse:min-w-11",
                          isChosen && "bg-muted ring-1 ring-foreground/30",
                        )}
                        key={key}
                        onClick={() => handleReact(isChosen ? null : type)}
                        type="button"
                      >
                        {emoji}
                        {count > 0 && <span className="text-sm font-medium tabular-nums">{count}</span>}
                      </button>
                    );
                  })}
                  <span className="flex-1" />
                  {post.viewCount > 0 && (
                    <span className="flex items-center gap-1 px-2 text-xs text-muted-foreground tabular-nums">
                      <EyeIcon aria-hidden className="size-3.5" />
                      {post.viewCount}
                      <span className="sr-only">views</span>
                    </span>
                  )}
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

                <section aria-label="Comments" className="flex flex-col gap-4 border-t pt-4">
                  {threads.length === 0 && (
                    <p className="py-4 text-center text-muted-foreground">No comments yet. Add the first one.</p>
                  )}
                  {threads.map((comment) => (
                    <div className="flex flex-col gap-2" key={comment.id}>
                      {renderComment(comment)}
                      {comment.replyCount > 0 && (
                        <Button
                          aria-expanded={Boolean(expandedReplies[comment.id])}
                          className="ml-9 h-7 w-fit px-2 text-xs text-muted-foreground"
                          disabled={loadingReplies[comment.id]}
                          onClick={() => toggleReplies(comment.id)}
                          size="sm"
                          variant="ghost"
                        >
                          {loadingReplies[comment.id] ? (
                            <Spinner />
                          ) : expandedReplies[comment.id] ? (
                            <ChevronUpIcon />
                          ) : (
                            <ChevronDownIcon />
                          )}
                          {expandedReplies[comment.id]
                            ? "Hide Replies"
                            : `View ${comment.replyCount} ${comment.replyCount === 1 ? "Reply" : "Replies"}`}
                        </Button>
                      )}
                      {expandedReplies[comment.id] && (
                        <div className="ml-4 flex flex-col gap-3 border-l pl-4">
                          {expandedReplies[comment.id].map((reply) => (
                            <div key={reply.id}>{renderComment(reply, comment.id)}</div>
                          ))}
                        </div>
                      )}
                      {replyingTo === comment.id && (
                        <form
                          className="ml-11 flex items-center gap-1"
                          onSubmit={(event) => {
                            event.preventDefault();
                            handleSubmitReply(comment.id);
                          }}
                        >
                          <Input
                            aria-label={`Reply to ${replyTargetName}`}
                            maxLength={1000}
                            onChange={(e) => setReplyContent(e.target.value)}
                            placeholder={`Reply to ${replyTargetName}…`}
                            ref={replyInputRef}
                            value={replyContent}
                          />
                          <Button
                            aria-label="Send Reply"
                            disabled={replySubmitting || !replyContent.trim()}
                            size="icon"
                            type="submit"
                          >
                            {replySubmitting ? <Spinner /> : <SendIcon />}
                          </Button>
                          <Button
                            aria-label="Cancel Reply"
                            onClick={closeReply}
                            size="icon"
                            type="button"
                            variant="ghost"
                          >
                            <XIcon />
                          </Button>
                        </form>
                      )}
                    </div>
                  ))}
                </section>
              </div>

              <form
                className="sticky bottom-0 order-4 flex shrink-0 gap-2 border-t bg-popover p-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  handleAddComment();
                }}
              >
                <Input
                  aria-label="Comment"
                  maxLength={1000}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Add a comment…"
                  value={newComment}
                />
                <Button aria-label="Send Comment" disabled={submitting || !newComment.trim()} size="icon" type="submit">
                  {submitting ? <Spinner /> : <SendIcon />}
                </Button>
              </form>
            </div>
          </div>
        )}

        {report && <ReportDialog id={report.id} onOpenChange={setReportOpen} open={reportOpen} type={report.type} />}
        <ConfirmDialog
          action="Delete"
          description={
            deleting?.commentId
              ? "The comment is removed for everyone."
              : "The post and its comments are removed for everyone."
          }
          onConfirm={() => (deleting?.commentId ? handleDeleteComment(deleting.commentId) : handleDelete())}
          onOpenChange={(next) => !next && setDeleting(null)}
          open={deleting !== null}
          title={deleting?.commentId ? "Delete This Comment?" : "Delete This Post?"}
        />
      </DialogContent>
    </Dialog>
  );
}
