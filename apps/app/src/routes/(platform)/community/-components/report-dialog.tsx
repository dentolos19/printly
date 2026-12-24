import { AlertTriangleIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "#/components/ui/field";
import { RadioGroup, RadioGroupItem } from "#/components/ui/radio-group";
import { Spinner } from "#/components/ui/spinner";
import { Textarea } from "#/components/ui/textarea";
import { useServer } from "#/lib/providers/server";
import { type ReportReason, ReportReasonLabels, reportTarget, ReportType } from "#/lib/server/community";

const titles: Record<ReportType, string> = {
  [ReportType.Comment]: "Report Comment",
  [ReportType.Post]: "Report Post",
  [ReportType.User]: "Report Member",
};

type ReportDialogProps = {
  id: string;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  type: ReportType;
};

/** Reports a post, comment, or member. It stays open with the answers in place when the report could not be sent. */
export function ReportDialog({ id, onOpenChange, open, type }: ReportDialogProps) {
  const { api } = useServer();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setReason(null);
    setDescription("");
    setError(null);
  }, [id, open]);

  const handleSubmit = async () => {
    if (reason === null) return;
    setSending(true);
    setError(null);
    try {
      await api.community.createReport({
        ...reportTarget(type, id),
        description: description.trim() || undefined,
        reason,
      });
      toast.success("Report sent");
      onOpenChange(false);
    } catch (caught) {
      // The browser's own network errors are not written for visitors
      const isReason = caught instanceof Error && !(caught instanceof TypeError);
      setError(isReason ? caught.message : "The report could not be sent. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{titles[type]}</DialogTitle>
          <DialogDescription>Our team will review your report.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <FieldSet>
            <FieldLegend variant="label">What is wrong?</FieldLegend>
            <RadioGroup
              className="grid-cols-2 gap-x-4"
              onValueChange={(value) => setReason(Number(value) as ReportReason)}
              value={reason?.toString() ?? ""}
            >
              {Object.entries(ReportReasonLabels).map(([value, label]) => (
                <Field key={value} orientation="horizontal">
                  <RadioGroupItem id={`report-reason-${value}`} value={value} />
                  <FieldLabel className="py-1 font-normal pointer-coarse:py-2.5" htmlFor={`report-reason-${value}`}>
                    {label}
                  </FieldLabel>
                </Field>
              ))}
            </RadioGroup>
          </FieldSet>
          <Field>
            <FieldLabel htmlFor="report-description">Details (Optional)</FieldLabel>
            <Textarea
              id="report-description"
              maxLength={1000}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
              value={description}
            />
          </Field>
        </FieldGroup>
        {error && (
          <Alert variant="destructive">
            <AlertTriangleIcon />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)} variant="outline">
            Cancel
          </Button>
          <Button disabled={reason === null || sending} onClick={handleSubmit}>
            {sending && <Spinner data-icon="inline-start" />}
            Send Report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
