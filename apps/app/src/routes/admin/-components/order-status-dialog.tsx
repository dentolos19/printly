import { useEffect, useState } from "react";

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
import { Field, FieldGroup, FieldLabel, FieldTitle } from "#/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { type OrderStatus, OrderStatusColors, OrderStatusLabels, OrderStatusTransitions } from "#/lib/server/order";

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge className={OrderStatusColors[status]}>{OrderStatusLabels[status]}</Badge>;
}

export function OrderStatusDialog({
  loading,
  onConfirm,
  onOpenChange,
  open,
  order,
}: {
  loading: boolean;
  onConfirm: (status: OrderStatus) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  order: { id: string; status: OrderStatus } | null;
}) {
  const [status, setStatus] = useState<OrderStatus | null>(null);

  useEffect(() => {
    if (open) setStatus(null);
  }, [open]);

  if (!order) return null;

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Update Order Status</DialogTitle>
          <DialogDescription>Order #{order.id.slice(0, 8)}</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldTitle>Current Status</FieldTitle>
            <div>
              <OrderStatusBadge status={order.status} />
            </div>
          </Field>
          <Field>
            <FieldLabel htmlFor="order-status">New Status</FieldLabel>
            <Select
              onValueChange={(value) => setStatus(Number(value) as OrderStatus)}
              value={status === null ? "" : String(status)}
            >
              <SelectTrigger id="order-status">
                <SelectValue placeholder="Select a status" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {OrderStatusTransitions[order.status].map((next) => (
                    <SelectItem key={next} value={String(next)}>
                      {OrderStatusLabels[next]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button disabled={loading} onClick={() => onOpenChange(false)} variant="outline">
            Cancel
          </Button>
          <Button disabled={loading || status === null} onClick={() => status !== null && onConfirm(status)}>
            {loading ? "Updating…" : "Update Status"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
