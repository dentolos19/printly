import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { CheckCircle2, CircleAlert, Loader2 } from "lucide-react";
import { Suspense, useEffect, useState } from "react";

import { Button } from "#/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "#/components/ui/card";
import { useServer } from "#/lib/providers/server";
import { PaymentStatus } from "#/lib/server/payment";

function CheckoutSuccessContent() {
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
      <div className="flex min-h-[60vh] items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Loader2 className="mb-4 h-12 w-12 animate-spin text-primary" />
            <p className="text-lg text-muted-foreground">Verifying your payment...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          {verificationFailed ? (
            <>
              <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/50">
                <CircleAlert className="size-10 text-amber-600 dark:text-amber-400" />
              </div>
              <CardTitle className="text-2xl">
                <h1>Payment Not Confirmed</h1>
              </CardTitle>
              <CardDescription>
                We could not confirm this payment. Check your orders to see its status before you pay again.
              </CardDescription>
            </>
          ) : (
            <>
              <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/50">
                <CheckCircle2 className="size-10 text-green-600 dark:text-green-400" />
              </div>
              <CardTitle className="text-2xl">
                <h1>Payment Successful</h1>
              </CardTitle>
              <CardDescription>Thank you for your purchase. Your order is now being processed.</CardDescription>
            </>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button asChild>
            <Link to="/orders">View My Orders</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/">Continue Shopping</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export const Route = createFileRoute("/checkout/success")({
  component: CheckoutSuccessPage,
});

function CheckoutSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Card className="w-full max-w-md">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Loader2 className="mb-4 h-12 w-12 animate-spin text-primary" />
              <p className="text-lg text-muted-foreground">Loading...</p>
            </CardContent>
          </Card>
        </div>
      }
    >
      <CheckoutSuccessContent />
    </Suspense>
  );
}
