import { CheckIcon, CircleCheckIcon, CircleXIcon, type LucideIcon, RotateCcwIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { OrderStatus } from "#/lib/server/order";
import { cn } from "#/lib/utils";

const stages = [
  { description: "Awaiting payment", label: "Payment", status: OrderStatus.PendingPayment },
  { description: "Payment received", label: "Paid", status: OrderStatus.Paid },
  { description: "Preparing order", label: "Processing", status: OrderStatus.Processing },
  { description: "On the way", label: "Shipped", status: OrderStatus.Shipped },
  { description: "Order complete", label: "Delivered", status: OrderStatus.Delivered },
];

/** Orders in these statuses have left the normal path, so a message replaces the steps. */
const outcomes: Partial<Record<OrderStatus, { description: string; icon: LucideIcon; title: string }>> = {
  [OrderStatus.Cancelled]: {
    description: "This order has been cancelled.",
    icon: CircleXIcon,
    title: "Order Cancelled",
  },
  [OrderStatus.RefundRequested]: {
    description: "Your refund request is being reviewed.",
    icon: RotateCcwIcon,
    title: "Refund Requested",
  },
  [OrderStatus.RefundApproved]: {
    description: "Your refund has been approved and is being processed.",
    icon: CircleCheckIcon,
    title: "Refund Approved",
  },
  [OrderStatus.Refunded]: {
    description: "This order has been refunded.",
    icon: CircleCheckIcon,
    title: "Refunded",
  },
};

export function OrderProgressTracker({ className, status }: { className?: string; status: OrderStatus }) {
  const outcome = outcomes[status];

  if (outcome) {
    return (
      <Alert className={className} role="status">
        <outcome.icon />
        <AlertTitle>{outcome.title}</AlertTitle>
        <AlertDescription>{outcome.description}</AlertDescription>
      </Alert>
    );
  }

  const current = stages.findIndex((stage) => stage.status === status);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <ol aria-label="Order Progress" className="isolate grid grid-cols-5">
        {stages.map((stage, index) => (
          <li
            aria-current={index === current ? "step" : undefined}
            className="relative flex flex-col items-center gap-2 text-center"
            key={stage.status}
          >
            {index > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-3 right-1/2 -z-10 h-0.5 w-full -translate-y-1/2",
                  index <= current ? "bg-primary" : "bg-border",
                )}
              />
            )}
            <span
              aria-hidden
              className={cn(
                "relative flex size-6 items-center justify-center rounded-full border-2",
                index <= current ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
                index === current && "ring-4 ring-primary/15",
              )}
            >
              {index <= current && <CheckIcon className="size-3.5" strokeWidth={3} />}
            </span>
            <span
              className={cn(
                "text-xs sm:text-sm",
                // The narrowest phones have no room for five names, so only the current one shows
                index === current ? "font-semibold" : "max-[22rem]:sr-only",
                index > current && "text-muted-foreground",
              )}
            >
              {stage.label}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-center text-sm text-muted-foreground">{stages[current]?.description}</p>
    </div>
  );
}
