import { useCallback, useEffect, useState } from "react";

import { Alert, AlertDescription } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "#/components/ui/dialog";
import { Spinner } from "#/components/ui/spinner";
import type { ConversationSummaryResponse } from "#/lib/server/conversation";
import { API_URL } from "#/lib/server/request";

export interface ConversationSummaryProps {
  conversationId: string;
  isOpen: boolean;
  onClose: () => void;
  authorizedFetch: (endpoint: string, init?: RequestInit) => Promise<Response>;
}

const sentimentLabels = { negative: "Negative", neutral: "Neutral", positive: "Positive" };

export function ConversationSummary({ conversationId, isOpen, onClose, authorizedFetch }: ConversationSummaryProps) {
  const [summary, setSummary] = useState<ConversationSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setSummary(null);
    try {
      const response = await authorizedFetch(`${API_URL}/conversation/${conversationId}/summary`, {
        method: "POST",
      });
      if (!response.ok) {
        throw new Error("The summary could not be made.");
      }
      const data: ConversationSummaryResponse = await response.json();
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The summary could not be made.");
    } finally {
      setIsLoading(false);
    }
  }, [conversationId, authorizedFetch]);

  useEffect(() => {
    if (isOpen) {
      fetchSummary();
    }
  }, [isOpen, fetchSummary]);

  return (
    <Dialog onOpenChange={(open) => !open && onClose()} open={isOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>AI Summary</DialogTitle>
          <DialogDescription>Written by AI from this conversation. Check anything important.</DialogDescription>
        </DialogHeader>

        {isLoading && (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground" role="status">
            <Spinner />
            Reading the conversation…
          </div>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              {error}
              <Button onClick={fetchSummary} size="sm" variant="outline">
                Try Again
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {summary && (
          <div className="flex max-h-[60dvh] flex-col gap-5 overflow-y-auto text-sm" tabIndex={0}>
            <p className="leading-relaxed">{summary.summary}</p>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg bg-muted p-4 sm:grid-cols-4">
              {[
                ["Messages", summary.messageCount],
                ["Duration", summary.durationMinutes < 1 ? "Under 1 min" : `${summary.durationMinutes} min`],
                ["Tone", sentimentLabels[summary.sentiment] ?? sentimentLabels.neutral],
                ["Outcome", summary.resolved ? "Resolved" : "Unresolved"],
              ].map(([label, value]) => (
                <div className="flex flex-col" key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            <SummaryList items={summary.keyPoints} title="Key Points" />
            <SummaryList items={summary.actionItems} title="Next Steps" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SummaryList({ items, title }: { items: string[]; title: string }) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="font-semibold">{title}</h3>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
