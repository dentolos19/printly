import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import { ConversationPriorityLabels, ConversationStatusLabels } from "#/components/chat/conversation-badges";
import { ConversationWorkspace } from "#/components/chat/conversation-workspace";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { useChat } from "#/hooks/use-chat";
import { useServer } from "#/lib/providers/server";
import { textSearch } from "#/lib/search";
import { pageHead } from "#/lib/seo";
import type { ConversationPriority, ConversationStatus } from "#/lib/server/conversation";

export const Route = createFileRoute("/admin/chat")({
  validateSearch: textSearch("conversation"),
  component: AdminChatPage,
  head: () => pageHead("Support Inbox"),
});

function AdminChatPage() {
  const { conversation: linkedConversationId } = Route.useSearch();
  const { api } = useServer();
  const chat = useChat({ isStaff: true, linkedConversationId });
  const conversation = chat.selectedConversation;

  async function updateStatus(id: string, status: ConversationStatus) {
    try {
      await api.conversation.updateStatus(id, status);
      chat.updateConversation(id, { status });
    } catch (error) {
      console.error("Failed to update the status:", error);
      toast.error("The status could not be changed.");
    }
  }

  async function updatePriority(id: string, priority: ConversationPriority) {
    try {
      await api.conversation.updatePriority(id, priority);
      chat.updateConversation(id, { priority });
    } catch (error) {
      console.error("Failed to update the priority:", error);
      toast.error("The priority could not be changed.");
    }
  }

  return (
    <ConversationWorkspace
      chat={chat}
      controls={
        conversation && (
          <>
            <Select
              onValueChange={(value) => updateStatus(conversation.id, Number(value) as ConversationStatus)}
              value={String(conversation.status)}
            >
              <SelectTrigger aria-label="Status" className="w-32 max-lg:flex-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {Object.entries(ConversationStatusLabels).map(([value, label]) => (
                    // A conversation is pending only until someone answers it
                    <SelectItem disabled={value === "0"} key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Select
              onValueChange={(value) => updatePriority(conversation.id, Number(value) as ConversationPriority)}
              value={String(conversation.priority)}
            >
              <SelectTrigger aria-label="Priority" className="w-32 max-lg:flex-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {Object.entries(ConversationPriorityLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </>
        )
      }
      emptyMessage="Questions from customers appear here."
      title="Support Inbox"
    />
  );
}
