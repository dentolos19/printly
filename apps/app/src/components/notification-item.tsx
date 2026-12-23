import {
  ArchiveIcon,
  AtSignIcon,
  BellIcon,
  HeartIcon,
  type LucideIcon,
  MegaphoneIcon,
  MessageCircleIcon,
  MessageSquareIcon,
  ReceiptIcon,
  Share2Icon,
  Trash2Icon,
  UserPlusIcon,
} from "lucide-react";

import { Button } from "#/components/ui/button";
import { NotificationType } from "#/lib/server/notification";
import { cn } from "#/lib/utils";

const icons: Record<NotificationType, LucideIcon> = {
  [NotificationType.ConversationCreated]: MessageCircleIcon,
  [NotificationType.ConversationAssigned]: MessageCircleIcon,
  [NotificationType.ConversationStatusChanged]: MessageCircleIcon,
  [NotificationType.ConversationPriorityChanged]: MessageCircleIcon,
  [NotificationType.NewMessage]: MessageCircleIcon,
  [NotificationType.ConversationClosed]: MessageCircleIcon,
  [NotificationType.MentionedInMessage]: AtSignIcon,
  [NotificationType.AdminJoinedConversation]: MessageCircleIcon,
  [NotificationType.BroadcastSent]: MegaphoneIcon,
  [NotificationType.RefundRequested]: ReceiptIcon,
  [NotificationType.RefundApproved]: ReceiptIcon,
  [NotificationType.RefundRejected]: ReceiptIcon,
  [NotificationType.RefundCompleted]: ReceiptIcon,
  [NotificationType.NewFollower]: UserPlusIcon,
  [NotificationType.PostLiked]: HeartIcon,
  [NotificationType.PostCommented]: MessageSquareIcon,
  [NotificationType.CommentReplied]: MessageSquareIcon,
  [NotificationType.Mentioned]: AtSignIcon,
  [NotificationType.FollowRequested]: UserPlusIcon,
  [NotificationType.FollowRequestApproved]: UserPlusIcon,
  [NotificationType.CommentReacted]: HeartIcon,
  [NotificationType.PostShared]: Share2Icon,
};

/** The API sends a type as a number, and the real-time hub sends it as a name. */
function getIcon(type: number | string) {
  const value = typeof type === "number" ? type : NotificationType[type as keyof typeof NotificationType];
  return icons[value as NotificationType] ?? BellIcon;
}

function formatTime(value: string) {
  const date = new Date(value);
  const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ago`;
  if (minutes < 7 * 24 * 60) return `${Math.floor(minutes / (24 * 60))}d ago`;
  return date.toLocaleDateString();
}

/** A row that opens its notification anywhere outside its buttons. Place it in a list. */
export function NotificationItem({
  notification,
  onArchive,
  onDelete,
  onOpen,
}: {
  notification: { createdAt: string; isRead: boolean; message: string; title: string; type: number | string };
  onArchive?: () => void;
  onDelete: () => void;
  onOpen: () => void;
}) {
  const Icon = getIcon(notification.type);

  return (
    <li
      className={cn(
        "relative flex items-start gap-3 p-4 transition-colors hover:bg-muted/60",
        !notification.isRead && "bg-muted/40",
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon aria-hidden className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <button
          className={cn(
            "flex max-w-full items-center gap-2 text-left text-sm outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset",
            notification.isRead ? "font-medium" : "font-semibold",
          )}
          onClick={onOpen}
          type="button"
        >
          <span className="truncate">{notification.title}</span>
          {!notification.isRead && (
            <span className="size-2 shrink-0 rounded-full bg-destructive">
              <span className="sr-only">Unread</span>
            </span>
          )}
        </button>
        <p className="line-clamp-2 text-sm text-muted-foreground">{notification.message}</p>
        <time
          className="mt-1 block text-xs text-muted-foreground"
          dateTime={notification.createdAt}
          title={new Date(notification.createdAt).toLocaleString()}
        >
          {formatTime(notification.createdAt)}
        </time>
      </div>
      <div className="relative z-10 -my-1 -mr-1 flex shrink-0">
        {onArchive && (
          <Button aria-label={`Archive ${notification.title}`} onClick={onArchive} size="icon-sm" variant="ghost">
            <ArchiveIcon />
          </Button>
        )}
        <Button aria-label={`Delete ${notification.title}`} onClick={onDelete} size="icon-sm" variant="ghost">
          <Trash2Icon />
        </Button>
      </div>
    </li>
  );
}
