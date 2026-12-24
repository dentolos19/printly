import { Link } from "@tanstack/react-router";
import { BotIcon, MessageCircleIcon, MinusIcon, SendIcon, TicketCheckIcon, XIcon } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import { MessageContent } from "#/components/chat/message-content";
import { Button } from "#/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Spinner } from "#/components/ui/spinner";
import { Textarea } from "#/components/ui/textarea";
import { formatMessageTime } from "#/lib/message";
import { useAuth } from "#/lib/providers/auth";
import { useServer } from "#/lib/providers/server";
import type { ChatbotAction, ChatbotMessage, ChatbotModel } from "#/lib/server/chatbot";
import { cn } from "#/lib/utils";

const MODEL_KEY = "printly-chatbot-model";

type ChatMessage = ChatbotMessage & {
  timestamp: Date;
  error?: boolean;
  actions?: ChatbotAction[];
};

export function ChatbotWidget() {
  const { tokens } = useAuth();
  const { api } = useServer();
  const isSignedIn = tokens !== null;
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [models, setModels] = useState<ChatbotModel[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>("openrouter/auto");
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isSignedIn) return;

    api.chatbot
      .getHistory()
      .then((data) =>
        setMessages(data.messages.map((message) => ({ ...message, timestamp: new Date(message.timestamp) }))),
      )
      .catch((error) => console.error("Failed to load the chat history:", error));
  }, [api.chatbot, isSignedIn]);

  useEffect(() => {
    if (!isSignedIn) return;

    api.chatbot
      .getModels()
      .then(({ models }) => {
        setModels(models);
        // The server may no longer offer the model someone chose before
        const saved = models.find(({ id }) => id === localStorage.getItem(MODEL_KEY));
        const model = saved ?? models.find(({ isDefault }) => isDefault);
        if (model) setSelectedModel(model.id);
      })
      .catch((error) => console.error("Failed to load the models:", error));
  }, [api.chatbot, isSignedIn]);

  const selectModel = (model: string) => {
    setSelectedModel(model);
    localStorage.setItem(MODEL_KEY, model);
  };

  // Keep the latest message in view
  useEffect(() => {
    scrollAreaRef.current?.scrollTo({ top: scrollAreaRef.current.scrollHeight });
  }, [isLoading, isMinimized, isOpen, messages]);

  // Focus textarea when chat opens
  useEffect(() => {
    if (isOpen && !isMinimized && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isOpen, isMinimized]);

  const sendMessage = async () => {
    const content = inputValue.trim();
    if (!content || isLoading) return;

    setInputValue("");
    setMessages((prev) => [...prev, { role: "user", content, timestamp: new Date() }]);
    setIsLoading(true);

    try {
      const history = messages.filter(({ error }) => !error).map(({ role, content }) => ({ role, content }));
      const answer = await api.chatbot.sendMessage({
        message: content,
        history: history.slice(-10),
        model: selectedModel,
      });
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: answer.message, timestamp: new Date(), actions: answer.actions },
      ]);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "The assistant could not answer. Try again in a moment.";
      setMessages((prev) => [...prev, { role: "assistant", content: reason, timestamp: new Date(), error: true }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!tokens?.accessToken) return null;

  if (!isOpen)
    return (
      <Button
        aria-label="Open Printly Assistant"
        className="fixed right-4 bottom-[calc(1rem+var(--concept-notice-height))] z-50 size-14 rounded-full shadow-lg md:right-6 md:bottom-[calc(1.5rem+var(--concept-notice-height))] [&_svg]:size-6!"
        onClick={() => setIsOpen(true)}
        size="icon"
        title="Printly Assistant"
      >
        <MessageCircleIcon />
      </Button>
    );

  return (
    <section
      aria-label="Printly Assistant"
      className={cn(
        "fixed right-2 bottom-[calc(0.5rem+var(--concept-notice-height))] z-50 flex flex-col overflow-hidden rounded-xl border bg-background shadow-xl sm:right-6 sm:bottom-[calc(1.5rem+var(--concept-notice-height))]",
        isMinimized
          ? "w-72"
          : "h-[min(38rem,calc(100dvh-1rem-var(--concept-notice-height)))] w-[calc(100vw-1rem)] sm:h-[min(38rem,calc(100dvh-6rem-var(--concept-notice-height)))] sm:w-104",
      )}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented) setIsOpen(false);
      }}
    >
      <header className="flex h-14 shrink-0 items-center gap-2 pr-2 pl-4 not-last:border-b">
        <BotIcon aria-hidden className="size-5" />
        <h2 className="min-w-0 flex-1 truncate font-semibold">Printly Assistant</h2>
        <Button
          aria-expanded={!isMinimized}
          aria-label={isMinimized ? "Expand" : "Minimize"}
          onClick={() => setIsMinimized(!isMinimized)}
          size="icon"
          variant="ghost"
        >
          {isMinimized ? <MessageCircleIcon /> : <MinusIcon />}
        </Button>
        <Button aria-label="Close" onClick={() => setIsOpen(false)} size="icon" variant="ghost">
          <XIcon />
        </Button>
      </header>

      {!isMinimized && (
        <>
          <div
            aria-label="Messages"
            className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
            ref={scrollAreaRef}
            role="log"
            tabIndex={0}
          >
            {messages.length === 0 && (
              <div className="m-auto flex max-w-xs flex-col gap-1 text-center text-sm">
                <p className="font-medium">How can I help?</p>
                <p className="text-pretty text-muted-foreground">
                  Ask about designs, orders, or finding your way around Printly. Answers come from AI and can be wrong.
                </p>
              </div>
            )}
            {messages.map((message, index) => (
              <div
                className={cn(
                  "flex max-w-[85%] flex-col gap-1",
                  message.role === "user" ? "items-end self-end" : "items-start self-start",
                )}
                key={index}
              >
                <div
                  className={cn(
                    "max-w-full rounded-2xl px-3.5 py-2",
                    message.role === "user"
                      ? "bg-primary text-sm wrap-anywhere whitespace-pre-wrap text-primary-foreground"
                      : message.error
                        ? "border border-destructive/40 text-destructive"
                        : "bg-muted",
                  )}
                >
                  {message.role === "user" ? message.content : <MessageContent>{message.content}</MessageContent>}
                </div>
                {message.actions
                  ?.filter((action) => action.type === "create_support_ticket")
                  .map((action) => (
                    <Link
                      className="flex max-w-full items-center gap-2 rounded-xl border p-3 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                      key={action.conversationId}
                      search={{ conversation: action.conversationId }}
                      to="/chat"
                    >
                      <TicketCheckIcon aria-hidden className="size-4 shrink-0" />
                      <span className="min-w-0">
                        <span className="block font-medium">Open Your Support Conversation</span>
                        <span className="block truncate text-muted-foreground">{action.subject}</span>
                      </span>
                    </Link>
                  ))}
                <span className="text-xs text-muted-foreground">{formatMessageTime(message.timestamp)}</span>
              </div>
            ))}
            {isLoading && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                <Spinner />
                Thinking…
              </div>
            )}
          </div>

          <div className="shrink-0 p-3 pt-0">
            <div className="flex flex-col rounded-xl border p-1.5 transition-shadow has-[textarea:focus-visible]:border-ring has-[textarea:focus-visible]:ring-3 has-[textarea:focus-visible]:ring-ring/50">
              <Textarea
                aria-label="Message"
                className="max-h-32 min-h-10 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
                onChange={(event) => setInputValue(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask a question"
                ref={textareaRef}
                rows={1}
                value={inputValue}
              />
              <div className="flex items-center justify-between gap-2">
                {models.length > 0 ? (
                  <Select onValueChange={selectModel} value={selectedModel}>
                    <SelectTrigger
                      aria-label="AI Model"
                      className="max-w-56 min-w-0 border-0 bg-transparent text-muted-foreground shadow-none dark:bg-transparent"
                      size="sm"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {models.map((model) => (
                          <SelectItem key={model.id} title={model.description} value={model.id}>
                            {model.displayName}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                ) : (
                  <span />
                )}
                <Button aria-label="Send" disabled={!inputValue.trim() || isLoading} onClick={sendMessage} size="icon">
                  <SendIcon />
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
