import { Badge } from "#/components/ui/badge";
import type { ConversationPriority, ConversationStatus } from "#/lib/server/conversation";

export const ConversationStatusLabels: Record<ConversationStatus, string> = {
  0: "Pending",
  1: "Active",
  2: "Resolved",
  3: "Closed",
};

export const ConversationPriorityLabels: Record<ConversationPriority, string> = {
  0: "Low",
  1: "Normal",
  2: "High",
  3: "Urgent",
};

const statusColors: Record<ConversationStatus, string> = {
  0: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300",
  1: "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300",
  2: "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300",
  3: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300",
};

export function ConversationStatusBadge({ status }: { status: ConversationStatus }) {
  return <Badge className={statusColors[status]}>{ConversationStatusLabels[status]}</Badge>;
}

/** Marks a conversation that needs attention first. The usual priorities show nothing. */
export function ConversationPriorityBadge({ priority }: { priority: ConversationPriority }) {
  if (priority < 2) return null;
  return (
    <Badge
      className={
        priority === 3
          ? "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300"
          : "bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300"
      }
    >
      {ConversationPriorityLabels[priority]}
    </Badge>
  );
}
