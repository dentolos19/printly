import { MessagesSquareIcon } from "lucide-react";
import { useState } from "react";

import {
  ConversationPriorityBadge,
  ConversationStatusBadge,
  ConversationStatusLabels,
} from "#/components/chat/conversation-badges";
import { SearchField } from "#/components/data-table";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "#/components/ui/empty";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Skeleton } from "#/components/ui/skeleton";
import { formatRelativeTime, toPlainText } from "#/lib/message";
import type { ConversationSummary } from "#/lib/server/conversation";
import { cn } from "#/lib/utils";

export type ConversationListProps = {
  conversations: ConversationSummary[];
  emptyMessage: string;
  loading: boolean;
  selectedId: string | null;
  /** Names each conversation after its customer, for staff who read many of them. */
  showCustomer: boolean;
  onSelect: (id: string) => void;
};

export function ConversationList({
  conversations,
  emptyMessage,
  loading,
  onSelect,
  selectedId,
  showCustomer,
}: ConversationListProps) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  const query = search.trim().toLowerCase();
  const matches = conversations
    .filter(
      (conversation) =>
        (status === "all" || conversation.status === Number(status)) &&
        [conversation.subject, showCustomer && conversation.customerName, conversation.lastMessage?.content].some(
          (text) => (text || "").toLowerCase().includes(query),
        ),
    )
    .sort((a, b) => (b.lastMessageAt ?? b.createdAt).localeCompare(a.lastMessageAt ?? a.createdAt));

  if (loading && conversations.length === 0)
    return (
      <div aria-busy aria-label="Loading conversations" className="flex flex-col gap-5 p-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div className="flex flex-col gap-2" key={index}>
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-full" />
          </div>
        ))}
      </div>
    );

  if (conversations.length === 0)
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MessagesSquareIcon />
          </EmptyMedia>
          <EmptyTitle>No Conversations</EmptyTitle>
          <EmptyDescription>{emptyMessage}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );

  return (
    <>
      <div className="flex shrink-0 gap-2 border-b p-3">
        <SearchField className="sm:min-w-0" label="Search" onChange={setSearch} value={search} />
        <Select onValueChange={setStatus} value={status}>
          <SelectTrigger aria-label="Status" className="w-28 shrink-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">All</SelectItem>
              {Object.entries(ConversationStatusLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {matches.length === 0 && (
          <li className="px-4 py-12 text-center text-sm text-muted-foreground">No conversations match.</li>
        )}
        {matches.map((conversation) => {
          const { lastMessage, unreadCount } = conversation;
          const subject = conversation.subject || "Conversation";

          return (
            <li className="border-b" key={conversation.id}>
              <button
                aria-current={selectedId === conversation.id || undefined}
                className="flex w-full flex-col gap-1 px-4 py-3 text-left text-sm outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset aria-current:bg-muted"
                onClick={() => onSelect(conversation.id)}
              >
                <span className="flex w-full items-baseline gap-2">
                  <span className={cn("min-w-0 flex-1 truncate", unreadCount > 0 ? "font-semibold" : "font-medium")}>
                    {showCustomer ? conversation.customerName : subject}
                  </span>
                  <time
                    className="shrink-0 text-xs text-muted-foreground"
                    dateTime={conversation.lastMessageAt ?? conversation.createdAt}
                  >
                    {formatRelativeTime(conversation.lastMessageAt ?? conversation.createdAt)}
                  </time>
                </span>
                {showCustomer && <span className="w-full truncate">{subject}</span>}
                <span className="flex w-full items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">
                    {lastMessage
                      ? lastMessage.isDeleted
                        ? "Message deleted"
                        : toPlainText(lastMessage.content)
                      : "No messages yet"}
                  </span>
                  {unreadCount > 0 && (
                    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-medium text-primary-foreground tabular-nums">
                      {unreadCount > 99 ? "99+" : unreadCount}
                      <span className="sr-only"> unread</span>
                    </span>
                  )}
                </span>
                <span className="mt-1 flex gap-1.5">
                  <ConversationStatusBadge status={conversation.status} />
                  <ConversationPriorityBadge priority={conversation.priority} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
