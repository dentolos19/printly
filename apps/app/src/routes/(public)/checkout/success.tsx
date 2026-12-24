import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { CircleAlertIcon, CircleCheckIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { StatusPage } from "#/components/status-page";
import { Button } from "#/components/ui/button";
import { Spinner } from "#/components/ui/spinner";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import { PaymentStatus } from "#/lib/server/payment";

function CheckoutSuccessPage() {
  const search = useSearch({ strict: false }) as Record<string, string | undefined>;
  const paymentId = search["payment_id"];
  const server = useServer();

  const [loading, setLoading] = useState(true);
  const [verificationFailed, setVerificationFailed] = useState(false);

  useEffect(() => {
    if (!paymentId) {
      setVerificationFailed(true);
      setLoading(false);
      return;
    }

    const verifyPayment = async () => {
      try {
        const payment = await server.api.payment.verifyPayment(paymentId);
        setVerificationFailed(payment.status !== PaymentStatus.Paid);
      } catch (err) {
        console.error("Failed to verify payment:", err);
        setVerificationFailed(true);
      } finally {
        setLoading(false);
      }
    };

    verifyPayment();
  }, [paymentId, server.api.payment]);

  if (loading) {
    return (
      <main
        className="flex min-h-dvh flex-col items-center justify-center gap-3 p-4 text-muted-foreground"
        role="status"
      >
        <Spinner className="size-6" />
        <p>Verifying your payment…</p>
      </main>
    );
  }

  return (
    <StatusPage
      description={
        verificationFailed
          ? "We could not confirm this payment. Check your orders to see its status before you pay again."
          : "Thank you for your purchase. Your order is now being processed."
      }
      icon={verificationFailed ? CircleAlertIcon : CircleCheckIcon}
      title={verificationFailed ? "Payment Not Confirmed" : "Payment Successful"}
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

export const Route = createFileRoute("/(public)/checkout/success")({
  component: CheckoutSuccessPage,
  head: () => pageHead("Payment Complete"),
});
