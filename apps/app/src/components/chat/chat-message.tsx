import { CheckCheckIcon, CheckIcon, CornerUpLeftIcon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import { FileAttachment } from "#/components/chat/file-attachment";
import { MessageContent } from "#/components/chat/message-content";
import { VoiceMessagePlayer } from "#/components/chat/voice-message-player";
import { ConfirmDialog } from "#/components/confirm-dialog";
import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import { Button } from "#/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { Textarea } from "#/components/ui/textarea";
import { formatMessageDay, formatMessageTime, toPlainText } from "#/lib/message";
import type { ConversationMessage } from "#/lib/server/conversation";
import { cn } from "#/lib/utils";

export type ChatMessageProps = {
  isCurrentUser: boolean;
  message: ConversationMessage;
  /** Whether this message starts a run from its sender, so the name and picture show once per run. */
  startsRun: boolean;
  onDelete: () => void;
  onEdit: (content: string) => void;
  onReply: () => void;
};

export function ChatMessage({ isCurrentUser, message, onDelete, onEdit, onReply, startsRun }: ChatMessageProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { content, isDeleted } = message;
  const hasFile = !isDeleted && message.fileUrl && message.fileName && message.fileType;
  const hasVoice = !isDeleted && message.voiceMessageUrl && message.voiceMessageDuration;
  // The server fills in the text of a file or voice message that came without any
  const hasText = !(hasVoice && content.startsWith("🎤")) && !(hasFile && content.startsWith("📎"));

  const saveDraft = () => {
    const next = draft?.trim();
    if (next && next !== content) onEdit(next);
    setDraft(null);
  };

  return (
    <div
      className={cn("group flex gap-3", isCurrentUser && "flex-row-reverse", startsRun ? "mt-4 first:mt-0" : "mt-1")}
    >
      {!isCurrentUser && (
        <Avatar className={cn("mt-5", !startsRun && "invisible h-0")}>
          <AvatarFallback>{message.senderName.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
      )}
      <div
        className={cn(
          "flex max-w-[85%] min-w-0 flex-col gap-1 sm:max-w-[75%]",
          isCurrentUser ? "items-end" : "items-start",
          draft !== null && "w-full",
        )}
      >
        {!isCurrentUser && startsRun && (
          <span className="text-xs font-medium text-muted-foreground">{message.senderName}</span>
        )}
        {message.replyToContent && (
          <blockquote className="max-w-full border-l-2 pl-3 text-xs text-muted-foreground">
            <span className="font-medium">{message.replyToSenderName}</span>
            <p className="line-clamp-2 wrap-anywhere">{toPlainText(message.replyToContent)}</p>
          </blockquote>
        )}
        {draft !== null ? (
          <form
            className="flex w-full flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              saveDraft();
            }}
          >
            <Textarea
              aria-label="Edit message"
              autoFocus
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setDraft(null);
              }}
              value={draft}
            />
            <div className="flex justify-end gap-2">
              <Button onClick={() => setDraft(null)} size="sm" type="button" variant="ghost">
                Cancel
              </Button>
              <Button disabled={!draft.trim()} size="sm" type="submit">
                Save
              </Button>
            </div>
          </form>
        ) : (
          <div className={cn("flex max-w-full min-w-0 items-center gap-1", isCurrentUser && "flex-row-reverse")}>
            <div className={cn("flex min-w-0 flex-col gap-1", isCurrentUser ? "items-end" : "items-start")}>
              {hasVoice && (
                <VoiceMessagePlayer duration={message.voiceMessageDuration!} url={message.voiceMessageUrl!} />
              )}
              {hasFile && (
                <FileAttachment
                  fileName={message.fileName!}
                  fileSize={message.fileSize ?? 0}
                  fileType={message.fileType!}
                  url={message.fileUrl!}
                />
              )}
              {hasText && (
                <div
                  className={cn(
                    "max-w-full rounded-2xl px-3.5 py-2",
                    isDeleted
                      ? "border text-muted-foreground italic"
                      : isCurrentUser
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted",
                  )}
                >
                  <MessageContent>{content}</MessageContent>
                </div>
              )}
            </div>
            {!isDeleted && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    aria-label="Message Actions"
                    className="shrink-0 text-muted-foreground group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 pointer-fine:opacity-0"
                    size="icon-sm"
                    variant="ghost"
                  >
                    <MoreHorizontalIcon />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align={isCurrentUser ? "end" : "start"}>
                  <DropdownMenuGroup>
                    <DropdownMenuItem onClick={onReply}>
                      <CornerUpLeftIcon />
                      Reply
                    </DropdownMenuItem>
                    {isCurrentUser && (
                      <>
                        {hasText && (
                          <DropdownMenuItem onClick={() => setDraft(content)}>
                            <PencilIcon />
                            Edit
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={() => setIsDeleting(true)} variant="destructive">
                          <Trash2Icon />
                          Delete
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        )}
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          {formatMessageTime(message.createdAt)}
          {message.isEdited && !isDeleted && ", edited"}
          {isCurrentUser &&
            !isDeleted &&
            (message.isRead ? (
              <CheckCheckIcon aria-label="Read" className="size-3.5" />
            ) : (
              <CheckIcon aria-label="Sent" className="size-3.5" />
            ))}
        </span>
      </div>
      <ConfirmDialog
        action="Delete Message"
        description="It is removed for everyone in the conversation. This cannot be undone."
        onConfirm={onDelete}
        onOpenChange={setIsDeleting}
        open={isDeleting}
        title="Delete This Message?"
      />
    </div>
  );
}

export function ChatDateSeparator({ date }: { date: string }) {
  return (
    <div className="flex items-center gap-3 py-4 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
      <time dateTime={date}>{formatMessageDay(date)}</time>
    </div>
  );
}
