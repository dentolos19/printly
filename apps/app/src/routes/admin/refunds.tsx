import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Clock, CreditCard, MessageSquare, XCircle } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { EmptyRow, TablePanel, TableSkeleton } from "#/components/data-table";
import { Page, PageHeader } from "#/components/page";
import { StatGroup } from "#/components/stat-card";
import { Badge } from "#/components/ui/badge";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { Textarea } from "#/components/ui/textarea";
import { useServer } from "#/lib/providers/server";
import {
  RefundReasonLabels,
  RefundStatus,
  RefundStatusColors,
  RefundStatusLabels,
  type RefundWithOrderResponse,
} from "#/lib/server/refund";

const groups = {
  pending: { label: "Pending Review", statuses: [RefundStatus.Requested, RefundStatus.UnderReview] },
  approved: { label: "Ready to Process", statuses: [RefundStatus.Approved, RefundStatus.Processing] },
  completed: { label: "Completed", statuses: [RefundStatus.Completed] },
  rejected: { label: "Rejected", statuses: [RefundStatus.Rejected, RefundStatus.Failed] },
};
type Group = keyof typeof groups;

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

export const Route = createFileRoute("/admin/refunds")({
  component: AdminRefundsPage,
});

function Detail({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right wrap-anywhere">{children}</dd>
    </div>
  );
}

function RefundDialog({
  loading,
  onApprove,
  onOpenChange,
  onProcess,
  onReject,
  open,
  refund,
}: {
  loading: boolean;
  onApprove: (amount: number, notes?: string) => void;
  onOpenChange: (open: boolean) => void;
  onProcess: () => void;
  onReject: (notes?: string) => void;
  open: boolean;
  refund: RefundWithOrderResponse;
}) {
  const [amount, setAmount] = useState(refund.requestedAmount.toFixed(2));
  const [notes, setNotes] = useState(refund.adminNotes ?? "");
  const undecided = groups.pending.statuses.includes(refund.status);
  const invalidAmount = !(Number(amount) > 0 && Number(amount) <= refund.orderTotalAmount);

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Refund for Order #{refund.orderId.slice(0, 8)}</DialogTitle>
          <DialogDescription>Requested by {refund.requestedByUserName}</DialogDescription>
        </DialogHeader>

        <dl className="flex flex-col gap-2 rounded-lg bg-muted p-4 text-sm tabular-nums">
          <Detail label="Status">
            <Badge className={RefundStatusColors[refund.status]}>{RefundStatusLabels[refund.status]}</Badge>
          </Detail>
          <Detail label="Reason">{RefundReasonLabels[refund.reason]}</Detail>
          <Detail label="Requested Amount">${refund.requestedAmount.toFixed(2)}</Detail>
          {!!refund.approvedAmount && <Detail label="Approved Amount">${refund.approvedAmount.toFixed(2)}</Detail>}
          <Detail label="Order Total">${refund.orderTotalAmount.toFixed(2)}</Detail>
          <Detail label="Requested">{formatDateTime(refund.requestedAt)}</Detail>
          {refund.processedAt && <Detail label="Decided">{formatDateTime(refund.processedAt)}</Detail>}
          {refund.customerNotes && <Detail label="Customer Note">{refund.customerNotes}</Detail>}
          {refund.adminNotes && !undecided && <Detail label="Staff Note">{refund.adminNotes}</Detail>}
        </dl>

        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link params={{ id: refund.orderId }} to="/admin/orders/$id">
              View Order
            </Link>
          </Button>
          {refund.conversationId && (
            <Button asChild size="sm" variant="outline">
              <Link search={{ conversation: refund.conversationId }} to="/admin/support">
                <MessageSquare data-icon="inline-start" />
                Open Chat
              </Link>
            </Button>
          )}
        </div>

        {undecided && (
          <FieldGroup>
            <Field data-invalid={invalidAmount || undefined}>
              <FieldLabel htmlFor="approved-amount">Amount to Refund ($)</FieldLabel>
              <Input
                aria-invalid={invalidAmount}
                id="approved-amount"
                inputMode="decimal"
                max={refund.orderTotalAmount}
                min="0.01"
                onChange={(event) => setAmount(event.target.value)}
                step="0.01"
                type="number"
                value={amount}
              />
              {invalidAmount && (
                <FieldError>Enter an amount up to the order total of ${refund.orderTotalAmount.toFixed(2)}.</FieldError>
              )}
            </Field>
            <Field>
              <FieldLabel htmlFor="staff-notes">Note (Optional)</FieldLabel>
              <Textarea
                id="staff-notes"
                maxLength={1000}
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
                value={notes}
              />
              <FieldDescription>The customer sees this with your decision.</FieldDescription>
            </Field>
          </FieldGroup>
        )}

        <DialogFooter>
          {undecided ? (
            <>
              <Button disabled={loading} onClick={() => onReject(notes.trim() || undefined)} variant="destructive">
                Reject
              </Button>
              <Button
                disabled={loading || invalidAmount}
                onClick={() => onApprove(Number(amount), notes.trim() || undefined)}
              >
                {loading ? "Saving…" : "Approve"}
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => onOpenChange(false)} variant="outline">
                Close
              </Button>
              {refund.status === RefundStatus.Approved && (
                <Button disabled={loading} onClick={onProcess}>
                  <CreditCard data-icon="inline-start" />
                  {loading ? "Processing…" : "Process Refund"}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AdminRefundsPage() {
  const server = useServer();
  const [refunds, setRefunds] = useState<RefundWithOrderResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<RefundWithOrderResponse | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [filter, setFilter] = useState<Group | "all">("pending");

  const loadRefunds = useCallback(async () => {
    try {
      setRefunds(await server.api.refund.getAllRefunds());
    } catch (error) {
      console.error("Failed to fetch refunds:", error);
      toast.error("Failed to load refunds", { description: "Please try refreshing the page." });
    } finally {
      setLoading(false);
    }
  }, [server]);

  useEffect(() => {
    loadRefunds();
  }, [loadRefunds]);

  const inGroup = (group: Group) => refunds.filter((refund) => groups[group].statuses.includes(refund.status));
  const visible = filter === "all" ? refunds : inGroup(filter);

  const handleApprove = async (approvedAmount?: number, adminNotes?: string) => {
    if (!selected) return;

    setIsProcessing(true);
    try {
      await server.api.refund.approveRefund(selected.id, {
        approvedAmount,
        adminNotes,
      });
      toast.success("Refund approved", {
        description: "The refund has been approved and is ready for processing.",
      });
      setDetailsOpen(false);
      loadRefunds();
    } catch (error) {
      console.error("Failed to approve refund:", error);
      toast.error("Failed to approve refund", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async (adminNotes?: string) => {
    if (!selected) return;

    setIsProcessing(true);
    try {
      await server.api.refund.rejectRefund(selected.id, { adminNotes });
      toast.success("Refund rejected", {
        description: "The refund request has been rejected.",
      });
      setDetailsOpen(false);
      loadRefunds();
    } catch (error) {
      console.error("Failed to reject refund:", error);
      toast.error("Failed to reject refund", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleProcess = async (refund: RefundWithOrderResponse) => {
    setIsProcessing(true);
    try {
      await server.api.refund.processRefund(refund.id);
      toast.success("Refund processed", {
        description: "The refund has been processed.",
      });
      setDetailsOpen(false);
      loadRefunds();
    } catch (error) {
      console.error("Failed to process refund:", error);
      toast.error("Failed to process refund", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Page>
      <PageHeader description="Requests from customers" title="Refunds" />

      <StatGroup
        loading={loading}
        stats={[
          { icon: Clock, label: "Pending Review", note: "Waiting for a decision", value: inGroup("pending").length },
          {
            icon: CheckCircle2,
            label: "Ready to Process",
            note: "Approved, not yet refunded",
            value: inGroup("approved").length,
          },
          { icon: CreditCard, label: "Completed", note: "Refunded", value: inGroup("completed").length },
          { icon: XCircle, label: "Rejected", note: "Not refunded", value: inGroup("rejected").length },
        ]}
      />

      <TablePanel
        toolbar={
          <Select onValueChange={(value) => setFilter(value as Group | "all")} value={filter}>
            <SelectTrigger aria-label="Status" className="sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">All Requests ({refunds.length})</SelectItem>
                {Object.entries(groups).map(([value, { label }]) => (
                  <SelectItem key={value} value={value}>
                    {label} ({inGroup(value as Group).length})
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        }
      >
        {loading ? (
          <TableSkeleton columns={6} rows={4} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead className="max-md:hidden">Customer</TableHead>
                <TableHead className="max-lg:hidden">Reason</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="max-sm:hidden">Status</TableHead>
                <TableHead className="max-lg:hidden">Requested</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.length === 0 && (
                <EmptyRow columns={7}>
                  {refunds.length === 0 ? "No refund requests yet." : "No requests in this group."}
                </EmptyRow>
              )}
              {visible.map((refund) => (
                <TableRow key={refund.id}>
                  <TableCell>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <Link
                        className="w-fit rounded-sm font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                        params={{ id: refund.orderId }}
                        to="/admin/orders/$id"
                      >
                        #{refund.orderId.slice(0, 8)}
                      </Link>
                      <span className="text-xs text-muted-foreground md:hidden">{refund.requestedByUserName}</span>
                      <span className="mt-1 sm:hidden">
                        <Badge className={RefundStatusColors[refund.status]}>{RefundStatusLabels[refund.status]}</Badge>
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-48 truncate max-md:hidden">{refund.requestedByUserName}</TableCell>
                  <TableCell className="text-muted-foreground max-lg:hidden">
                    {RefundReasonLabels[refund.reason]}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <span className="font-medium">${(refund.approvedAmount || refund.requestedAmount).toFixed(2)}</span>
                    <span className="block text-xs text-muted-foreground">
                      of ${refund.orderTotalAmount.toFixed(2)}
                    </span>
                  </TableCell>
                  <TableCell className="max-sm:hidden">
                    <Badge className={RefundStatusColors[refund.status]}>{RefundStatusLabels[refund.status]}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground max-lg:hidden">
                    {new Date(refund.requestedAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      onClick={() => {
                        setSelected(refund);
                        setDetailsOpen(true);
                      }}
                      size="sm"
                      variant="outline"
                    >
                      {groups.pending.statuses.includes(refund.status)
                        ? "Review"
                        : refund.status === RefundStatus.Approved
                          ? "Process"
                          : "View"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TablePanel>

      {selected && (
        <RefundDialog
          key={selected.id}
          loading={isProcessing}
          onApprove={handleApprove}
          onOpenChange={setDetailsOpen}
          onProcess={() => handleProcess(selected)}
          onReject={handleReject}
          open={detailsOpen}
          refund={selected}
        />
      )}
    </Page>
  );
}
