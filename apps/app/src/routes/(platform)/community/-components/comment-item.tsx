import { Link } from "@tanstack/react-router";
import { FlagIcon, MoreHorizontalIcon, TrashIcon } from "lucide-react";

import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import {
  type PostCommentResponse,
  type ReactionType,
  ReactionTypeEmojis,
  ReactionTypeLabels,
} from "#/lib/server/community";
import { cn } from "#/lib/utils";

type CommentItemProps = {
  comment: PostCommentResponse;
  isMine: boolean;
  isPostAuthor: boolean;
  onDelete: () => void;
  onReact: (reaction: ReactionType) => void;
  onReply: () => void;
  onReport: () => void;
};

/** One comment or reply under a post. */
export function CommentItem({ comment, isMine, isPostAuthor, onDelete, onReact, onReply, onReport }: CommentItemProps) {
  return (
    <article className="flex gap-3">
      <Link
        aria-hidden
        className="h-fit shrink-0 rounded-full"
        params={{ userId: comment.authorId }}
        tabIndex={-1}
        to="/user/$userId"
      >
        <Avatar className={comment.parentId ? "size-7" : "size-8"}>
          <AvatarFallback className="text-xs">{comment.authorName.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-x-2 text-sm">
          <Link
            className="rounded-sm font-semibold wrap-anywhere outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            params={{ userId: comment.authorId }}
            to="/user/$userId"
          >
            {comment.authorName}
          </Link>
          {isPostAuthor && <Badge variant="outline">Author</Badge>}
          <time className="text-xs text-muted-foreground" dateTime={comment.createdAt}>
            {new Date(comment.createdAt).toLocaleDateString("en-US", { day: "numeric", month: "short" })}
          </time>
        </header>
        <p className="leading-relaxed wrap-anywhere">{comment.content}</p>
        <div className="-ml-1.5 flex items-center">
          {Object.entries(ReactionTypeEmojis).map(([key, emoji]) => {
            const type = Number(key) as ReactionType;
            const isChosen = comment.userReaction === type;
            return (
              <button
                aria-label={ReactionTypeLabels[type]}
                aria-pressed={isChosen}
                className={cn(
                  "flex size-7 items-center justify-center rounded-full text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:size-11",
                  isChosen ? "bg-muted ring-1 ring-foreground/30" : "grayscale hover:grayscale-0",
                )}
                key={key}
                onClick={() => onReact(type)}
                type="button"
              >
                {emoji}
              </button>
            );
          })}
          {comment.reactionCount > 0 && (
            <span className="px-1 text-xs text-muted-foreground tabular-nums">
              {comment.reactionCount}
              <span className="sr-only"> reactions</span>
            </span>
          )}
          <Button className="h-7 px-2 text-xs text-muted-foreground" onClick={onReply} size="sm" variant="ghost">
            Reply
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                aria-label={`More Actions for ${comment.authorName}'s Comment`}
                className="ml-auto text-muted-foreground"
                size="icon-xs"
                variant="ghost"
              >
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {isMine ? (
                <DropdownMenuItem onClick={onDelete} variant="destructive">
                  <TrashIcon />
                  Delete
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={onReport}>
                  <FlagIcon />
                  Report
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </article>
  );
}
