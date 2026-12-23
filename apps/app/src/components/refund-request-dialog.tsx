import { Link } from "@tanstack/react-router";
import { MessageSquare } from "lucide-react";
import { type FormEvent, useState } from "react";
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
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Spinner } from "#/components/ui/spinner";
import { Textarea } from "#/components/ui/textarea";
import { useServer } from "#/lib/providers/server";
import type { OrderResponse } from "#/lib/server/order";
import {
  getAvailableRefundReasons,
  type RefundReason,
  RefundReasonLabels,
  type RefundResponse,
} from "#/lib/server/refund";

type RefundRequestDialogProps = {
  onOpenChange: (open: boolean) => void;
  onRequested: (refund: RefundResponse) => void;
  open: boolean;
  order: OrderResponse;
};

export function RefundRequestDialog({ onOpenChange, onRequested, open, order }: RefundRequestDialogProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Request Refund</DialogTitle>
          <DialogDescription>Tell us what went wrong with order #{order.id.slice(0, 8)}.</DialogDescription>
        </DialogHeader>
        <RefundRequestForm onCancel={() => onOpenChange(false)} onRequested={onRequested} order={order} />
      </DialogContent>
    </Dialog>
  );
}

function RefundRequestForm({
  onCancel,
  onRequested,
  order,
}: {
  onCancel: () => void;
  onRequested: (refund: RefundResponse) => void;
  order: OrderResponse;
}) {
  const { api } = useServer();
  const [amount, setAmount] = useState(order.totalAmount.toFixed(2));
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState<RefundReason | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const value = Number(amount);
  const amountError =
    amount !== "" && value > 0 && value <= order.totalAmount
      ? null
      : `Enter an amount from $0.01 to $${order.totalAmount.toFixed(2)}.`;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (amountError || reason === null) return;

    setSubmitting(true);
    try {
      const refund = await api.refund.createRefundRequest({
        customerNotes: notes.trim() || undefined,
        orderId: order.id,
        reason,
        requestedAmount: value,
      });
      onRequested(refund);
      toast.success("Refund requested.", {
        action: refund.conversationId && (
          <Button asChild className="ml-auto" size="sm">
            <Link search={{ conversation: refund.conversationId }} to="/chat">
              Open Chat
            </Link>
          </Button>
        ),
      });
    } catch (error) {
      toast.error("Could not request the refund.", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="refund-reason">Reason</FieldLabel>
          <Select
            onValueChange={(next) => setReason(Number(next) as RefundReason)}
            value={reason === null ? "" : String(reason)}
          >
            <SelectTrigger id="refund-reason">
              <SelectValue placeholder="Select a reason" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {getAvailableRefundReasons(order.status).map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {RefundReasonLabels[option]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field data-invalid={!!amountError}>
          <FieldLabel htmlFor="refund-amount">Amount ($)</FieldLabel>
          <Input
            aria-describedby="refund-amount-hint"
            aria-invalid={!!amountError}
            id="refund-amount"
            inputMode="decimal"
            max={order.totalAmount}
            min="0.01"
            onChange={(event) => setAmount(event.target.value)}
            step="0.01"
            type="number"
            value={amount}
          />
          {amountError ? (
            <FieldError id="refund-amount-hint">{amountError}</FieldError>
          ) : (
            <FieldDescription id="refund-amount-hint">
              You can ask for up to ${order.totalAmount.toFixed(2)}.
            </FieldDescription>
          )}
        </Field>

        <Field>
          <FieldLabel htmlFor="refund-notes">Details (Optional)</FieldLabel>
          <Textarea
            id="refund-notes"
            maxLength={1000}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            value={notes}
          />
        </Field>

        <Alert role="note">
          <MessageSquare />
          <AlertDescription>
            This opens a conversation with support, where you can add photos and follow the request.
          </AlertDescription>
        </Alert>
      </FieldGroup>

      <DialogFooter>
        <Button disabled={submitting} onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button disabled={submitting || reason === null || !!amountError} type="submit">
          {submitting && <Spinner data-icon="inline-start" />}
          {submitting ? "Requesting…" : "Request Refund"}
        </Button>
      </DialogFooter>
    </form>
  );
}
