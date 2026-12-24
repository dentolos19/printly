import { createFileRoute } from "@tanstack/react-router";
import { PlusIcon, SparklesIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AiMessageAssistant } from "#/components/chat/ai-message-assistant";
import { ConversationWorkspace } from "#/components/chat/conversation-workspace";
import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Textarea } from "#/components/ui/textarea";
import { useChat } from "#/hooks/use-chat";
import { useServer } from "#/lib/providers/server";
import { textSearch } from "#/lib/search";
import { pageHead } from "#/lib/seo";
import type { ConversationSummary } from "#/lib/server/conversation";

export const Route = createFileRoute("/(platform)/chat")({
  validateSearch: textSearch("conversation"),
  component: ChatPage,
  head: () => pageHead("Support Chat"),
});

function ChatPage() {
  const { conversation: linkedConversationId } = Route.useSearch();
  const chat = useChat({ linkedConversationId });
  const [newConversationOpen, setNewConversationOpen] = useState(false);

  return (
    <>
      <ConversationWorkspace
        actions={
          <Button onClick={() => setNewConversationOpen(true)}>
            <PlusIcon data-icon="inline-start" />
            New
          </Button>
        }
        chat={chat}
        emptyMessage="Start one to get help from Printly."
        title="Support Chat"
      />
      <NewConversationDialog
        isOpen={newConversationOpen}
        onOpenChange={setNewConversationOpen}
        onStarted={chat.addConversation}
      />
    </>
  );
}

function NewConversationDialog({
  isOpen,
  onOpenChange,
  onStarted,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onStarted: (conversation: ConversationSummary) => void;
}) {
  const { api } = useServer();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  async function startConversation() {
    if (!subject.trim()) return;
    setIsCreating(true);
    try {
      onStarted(
        await api.conversation.startConversation({
          subject: subject.trim(),
          initialMessage: message.trim() || null,
        }),
      );
      onOpenChange(false);
      setSubject("");
      setMessage("");
    } catch (error) {
      console.error("Failed to start the conversation:", error);
      toast.error(error instanceof Error ? error.message : "The conversation could not be started.");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <>
      <Dialog onOpenChange={onOpenChange} open={isOpen}>
        <DialogContent>
          <form
            className="contents"
            onSubmit={(event) => {
              event.preventDefault();
              startConversation();
            }}
          >
            <DialogHeader>
              <DialogTitle>New Conversation</DialogTitle>
              <DialogDescription>Printly Customer Support answers here.</DialogDescription>
            </DialogHeader>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="subject">Subject</FieldLabel>
                <Input
                  id="subject"
                  maxLength={200}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder="A question about my order"
                  required
                  value={subject}
                />
              </Field>
              <Field>
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel htmlFor="message">Message (Optional)</FieldLabel>
                  <Button
                    disabled={!subject.trim()}
                    onClick={() => setAssistantOpen(true)}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    <SparklesIcon data-icon="inline-start" />
                    Draft With AI
                  </Button>
                </div>
                <Textarea
                  id="message"
                  maxLength={10_000}
                  onChange={(event) => setMessage(event.target.value)}
                  rows={5}
                  value={message}
                />
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button onClick={() => onOpenChange(false)} type="button" variant="outline">
                Cancel
              </Button>
              <Button disabled={!subject.trim() || isCreating} type="submit">
                {isCreating ? "Starting…" : "Start Conversation"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AiMessageAssistant
        isOpen={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        onInsert={setMessage}
        subject={subject}
      />
    </>
  );
}
