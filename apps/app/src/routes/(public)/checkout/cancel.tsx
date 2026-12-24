import { createFileRoute, Link } from "@tanstack/react-router";
import { CircleXIcon } from "lucide-react";

import { StatusPage } from "#/components/status-page";
import { Button } from "#/components/ui/button";
import { pageHead } from "#/lib/seo";

function CheckoutCancelPage() {
  return (
    <StatusPage
      description="You were not charged. The order is waiting in your orders, where you can pay for it later."
      icon={CircleXIcon}
      title="Payment Cancelled"
    >
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link to="/orders">View My Orders</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/">Continue Shopping</Link>
        </Button>
      </div>
    </StatusPage>
  );
}

export const Route = createFileRoute("/(public)/checkout/cancel")({
  component: CheckoutCancelPage,
  head: () => pageHead("Payment Cancelled"),
});
