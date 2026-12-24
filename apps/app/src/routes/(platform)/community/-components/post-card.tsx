import { Link } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  ArchiveIcon,
  BookmarkIcon,
  EyeIcon,
  FlagIcon,
  HeartIcon,
  MessageCircleIcon,
  MoreHorizontalIcon,
  Share2Icon,
  TrashIcon,
  UndoIcon,
} from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "#/components/confirm-dialog";
import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "#/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import {
  PostStatus,
  type PostSummaryResponse,
  ReactionType,
  ReactionTypeEmojis,
  ReactionTypeLabels,
  ReportType,
} from "#/lib/server/community";
import { cn } from "#/lib/utils";

import { ReportDialog } from "./report-dialog";

interface PostCardProps {
  post: PostSummaryResponse;
  onReact: (postId: string, reaction: ReactionType | null) => void;
  onBookmark: (postId: string) => void;
  onComment: (postId: string) => void;
  onShare?: (postId: string) => void;
  onDelete?: (postId: string) => void;
  onArchive?: (postId: string, newStatus: PostStatus) => void;
  onTagClick?: (tag: string) => void;
  isOwner: boolean;
}

export function PostCard({
  post,
  onReact,
  onBookmark,
  onComment,
  onShare,
  onDelete,
  onArchive,
  onTagClick,
  isOwner,
}: PostCardProps) {
  const [showReactions, setShowReactions] = useState(false);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [nsfwRevealed, setNsfwRevealed] = useState(false);

  const truncateUsername = (name: string) => {
    if (name.includes("@")) {
      return name.split("@")[0];
    }
    return name;
  };

  return (
    <Card className="gap-4" size="sm">
      <CardHeader className="flex items-center gap-3">
        <Link
          className="group flex min-w-0 flex-1 items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          params={{ userId: post.authorId }}
          to="/user/$userId"
        >
          <Avatar className="size-10">
            <AvatarFallback>{post.authorName.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold group-hover:underline">{truncateUsername(post.authorName)}</span>
            <span className="text-xs text-muted-foreground">
              {new Date(post.createdAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </span>
        </Link>
        {post.isNsfw && <Badge variant="destructive">NSFW</Badge>}
        {isOwner && (onDelete || onArchive) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button aria-label="More Actions" size="icon-sm" variant="ghost">
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {onArchive && (
                <DropdownMenuItem
                  onClick={() =>
                    onArchive(
                      post.id,
                      post.postStatus === PostStatus.Published ? PostStatus.Archived : PostStatus.Published,
                    )
                  }
                >
                  {post.postStatus === PostStatus.Published ? (
                    <>
                      <ArchiveIcon />
                      Archive
                    </>
                  ) : (
                    <>
                      <UndoIcon />
                      Publish
                    </>
                  )}
                </DropdownMenuItem>
              )}
              {onDelete && (
                <DropdownMenuItem className="text-destructive" onClick={() => setDeleteOpen(true)}>
                  <TrashIcon />
                  Delete
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {!isOwner && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button aria-label="More Actions" size="icon-sm" variant="ghost">
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setReportDialogOpen(true)}>
                <FlagIcon />
                Report
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </CardHeader>
      {/* NSFW / Content Warning Overlay */}
      {post.photoUrl && (
        <div className="relative aspect-square w-full overflow-hidden bg-muted">
          <img
            alt={post.caption ? `Post: ${post.caption.slice(0, 100)}` : `Post by ${truncateUsername(post.authorName)}`}
            className={cn("size-full object-cover", (post.isNsfw || post.contentWarning) && !nsfwRevealed && "blur-xl")}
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
      <CardContent className="flex flex-col gap-3">
        <p className="leading-relaxed wrap-anywhere">{post.caption}</p>

        {/* Tags */}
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
      </CardContent>
      <CardFooter className="mt-auto justify-between">
        <div className="-ml-2 flex items-center">
          <div
            className="relative"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setShowReactions(false);
            }}
            onFocus={() => setShowReactions(true)}
            onMouseEnter={() => setShowReactions(true)}
            onMouseLeave={() => setShowReactions(false)}
          >
            <Button
              aria-label={`Like, ${post.reactionCount}`}
              aria-pressed={post.userReaction === ReactionType.Like}
              className={cn("gap-1", post.userReaction !== null && "text-destructive hover:text-destructive")}
              onClick={() => onReact(post.id, post.userReaction === ReactionType.Like ? null : ReactionType.Like)}
              size="sm"
              variant="ghost"
            >
              <HeartIcon className={cn(post.userReaction !== null && "fill-current")} />
              {post.reactionCount}
            </Button>
            {showReactions && (
              <div className="absolute bottom-full left-0 z-10 pb-2">
                <div className="flex gap-1 rounded-full border bg-popover p-1 shadow-md">
                  {Object.entries(ReactionTypeEmojis).map(([type, emoji]) => (
                    <button
                      aria-label={ReactionTypeLabels[Number(type) as ReactionType]}
                      aria-pressed={post.userReaction === Number(type)}
                      className={cn(
                        "flex size-9 items-center justify-center rounded-full text-lg outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:size-11",
                        post.userReaction === Number(type) && "bg-muted",
                      )}
                      key={type}
                      onClick={() => {
                        onReact(post.id, post.userReaction === Number(type) ? null : (Number(type) as ReactionType));
                        setShowReactions(false);
                      }}
                      type="button"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <Button
            aria-label={`Comments, ${post.commentCount}`}
            className="gap-1"
            onClick={() => onComment(post.id)}
            size="sm"
            variant="ghost"
          >
            <MessageCircleIcon />
            {post.commentCount}
          </Button>
          {onShare && (
            <Button
              aria-label={`Share, ${post.shareCount}`}
              className="gap-1"
              onClick={() => onShare(post.id)}
              size="sm"
              variant="ghost"
            >
              <Share2Icon />
              {post.shareCount > 0 && post.shareCount}
            </Button>
          )}
        </div>
        <div className="-mr-2 flex items-center gap-1">
          {post.viewCount > 0 && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
              <EyeIcon aria-hidden className="size-3.5" />
              {post.viewCount}
              <span className="sr-only">views</span>
            </span>
          )}
          <Button
            aria-label="Bookmark"
            aria-pressed={post.isBookmarked}
            onClick={() => onBookmark(post.id)}
            size="icon-sm"
            variant="ghost"
          >
            <BookmarkIcon className={cn(post.isBookmarked && "fill-current")} />
          </Button>
        </div>
      </CardFooter>

      <ReportDialog id={post.id} onOpenChange={setReportDialogOpen} open={reportDialogOpen} type={ReportType.Post} />
      {onDelete && (
        <ConfirmDialog
          action="Delete"
          description="The post and its comments are removed for everyone."
          onConfirm={() => onDelete(post.id)}
          onOpenChange={setDeleteOpen}
          open={deleteOpen}
          title="Delete This Post?"
        />
      )}
    </Card>
  );
}
