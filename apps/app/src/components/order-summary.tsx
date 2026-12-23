import { Link } from "@tanstack/react-router";
import { MessageSquare } from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import type { OrderResponse } from "#/lib/server/order";
import {
  RefundReasonLabels,
  type RefundResponse,
  RefundStatus,
  RefundStatusColors,
  RefundStatusLabels,
} from "#/lib/server/refund";

const activeRefundStatuses = [
  RefundStatus.Requested,
  RefundStatus.UnderReview,
  RefundStatus.Approved,
  RefundStatus.Processing,
];

function Row({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

export function OrderTotals({ order }: { order: OrderResponse }) {
  const subtotal = order.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const customization = order.items.reduce((sum, item) => sum + item.customizationPrice * item.quantity, 0);

  return (
    <dl className="flex flex-col gap-2 text-sm tabular-nums">
      <Row label="Products">${subtotal.toFixed(2)}</Row>
      {customization > 0 && <Row label="Customization">${customization.toFixed(2)}</Row>}
      <Row label="Shipping">Free</Row>
      <div className="mt-1 flex justify-between gap-4 border-t pt-3 text-lg font-semibold">
        <dt>Total</dt>
        <dd>${order.totalAmount.toFixed(2)}</dd>
      </div>
    </dl>
  );
}

export function RefundSummary({ refund, staff = false }: { refund: RefundResponse; staff?: boolean }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-muted p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-medium">Refund Request</h3>
        <Badge className={RefundStatusColors[refund.status]}>{RefundStatusLabels[refund.status]}</Badge>
      </div>
      <dl className="flex flex-col gap-1.5 tabular-nums">
        <Row label="Requested Amount">${refund.requestedAmount.toFixed(2)}</Row>
        <Row label="Reason">{RefundReasonLabels[refund.reason]}</Row>
        {!!refund.approvedAmount && <Row label="Approved Amount">${refund.approvedAmount.toFixed(2)}</Row>}
        {staff && refund.customerNotes && <Row label="Customer Note">{refund.customerNotes}</Row>}
        {refund.adminNotes && <Row label={staff ? "Staff Note" : "Note From Printly"}>{refund.adminNotes}</Row>}
      </dl>
      {refund.conversationId && activeRefundStatuses.includes(refund.status) && (
        <Button asChild className="w-fit" size="sm" variant="outline">
          <Link search={{ conversation: refund.conversationId }} to={staff ? "/admin/support" : "/messages"}>
            <MessageSquare data-icon="inline-start" />
            Continue in Chat
          </Link>
        </Button>
      )}
    </section>
  );
}
