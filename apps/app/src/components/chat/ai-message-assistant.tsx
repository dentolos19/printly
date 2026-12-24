import { SparklesIcon } from "lucide-react";
import { useCallback, useState } from "react";

import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Spinner } from "#/components/ui/spinner";
import { Textarea } from "#/components/ui/textarea";
import { API_URL } from "#/lib/server/request";

export interface AiMessageAssistantProps {
  isOpen: boolean;
  onClose: () => void;
  onInsert: (text: string) => void;
  subject: string;
  authorizedFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

export function AiMessageAssistant({ isOpen, onClose, onInsert, subject, authorizedFetch }: AiMessageAssistantProps) {
  const [draft, setDraft] = useState("");
  const [refinement, setRefinement] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = useCallback(async () => {
    setIsGenerating(true);
    setError(null);
    try {
      const prompt = [
        "You are a helpful writing assistant for a customer support platform called Printly (a print-on-demand service).",
        "Help the user write a clear, polite support message.",
        "",
        `Subject: ${subject}`,
        ...(draft.trim() ? [`The user started writing: "${draft.trim()}"`] : []),
        "",
        "Write a professional but friendly support message based on the above. Keep it concise (3-5 sentences).",
        "Write in first person as the customer. Do not use markdown formatting.",
        "Return ONLY the message text, nothing else.",
      ].join("\n");

      const response = await authorizedFetch(`${API_URL}/generate/text?prompt=${encodeURIComponent(prompt)}`);
      if (!response.ok) {
        throw new Error("The draft could not be written.");
      }
      const generatedText = await response.text();
      setDraft(generatedText);
      setHasGenerated(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The draft could not be written.");
    } finally {
      setIsGenerating(false);
    }
  }, [authorizedFetch, draft, subject]);

  const handleRefine = useCallback(async () => {
    if (!refinement.trim()) return;
    setIsGenerating(true);
    setError(null);
    try {
      const prompt = [
        "You are a helpful writing assistant. Refine the following support message based on the user's instructions.",
        "",
        "Current message:",
        `"${draft}"`,
        "",
        `Refinement instructions: ${refinement.trim()}`,
        "",
        "Return ONLY the refined message text, nothing else. Do not use markdown formatting.",
      ].join("\n");

      const response = await authorizedFetch(`${API_URL}/generate/text?prompt=${encodeURIComponent(prompt)}`);
      if (!response.ok) {
        throw new Error("The draft could not be changed.");
      }
      const refinedText = await response.text();
      setDraft(refinedText);
      setRefinement("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The draft could not be written.");
    } finally {
      setIsGenerating(false);
    }
  }, [authorizedFetch, draft, refinement]);

  const handleClose = useCallback(() => {
    setDraft("");
    setRefinement("");
    setHasGenerated(false);
    setError(null);
    onClose();
  }, [onClose]);

  const handleInsert = useCallback(() => {
    onInsert(draft);
    setDraft("");
    setRefinement("");
    setHasGenerated(false);
    setError(null);
  }, [draft, onInsert]);

  return (
    <Dialog onOpenChange={(open) => !open && handleClose()} open={isOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Draft With AI</DialogTitle>
          <DialogDescription>For your message about “{subject}”.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="ai-draft">Message</FieldLabel>
            <Textarea
              disabled={isGenerating}
              id="ai-draft"
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Add a few words about what you need, or leave this empty."
              rows={6}
              value={draft}
            />
          </Field>
          {hasGenerated && (
            <Field>
              <FieldLabel htmlFor="ai-refine">What Should Change?</FieldLabel>
              <div className="flex gap-2">
                <Input
                  disabled={isGenerating}
                  id="ai-refine"
                  onChange={(event) => setRefinement(event.target.value)}
                  placeholder="Make it shorter"
                  value={refinement}
                />
                <Button disabled={isGenerating || !refinement.trim()} onClick={handleRefine} variant="outline">
                  Refine
                </Button>
              </div>
            </Field>
          )}
          {error && <FieldError>{error}</FieldError>}
        </FieldGroup>
        <DialogFooter>
          <Button className="sm:mr-auto" disabled={isGenerating} onClick={handleGenerate} variant="outline">
            {isGenerating ? <Spinner data-icon="inline-start" /> : <SparklesIcon data-icon="inline-start" />}
            {isGenerating ? "Writing…" : hasGenerated ? "Write Again" : "Write a Draft"}
          </Button>
          <Button onClick={handleClose} variant="outline">
            Cancel
          </Button>
          <Button disabled={isGenerating || !draft.trim()} onClick={handleInsert}>
            Use Message
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
