import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "#/components/confirm-dialog";
import { ProductImage } from "#/components/product-image";
import { SiteHeader } from "#/components/site-header";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "#/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "#/components/ui/empty";
import { Separator } from "#/components/ui/separator";
import { Spinner } from "#/components/ui/spinner";
import { useAuth } from "#/lib/providers/auth";
import { type CartItem, useCart } from "#/lib/providers/cart";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import { ProductSizeLabels } from "#/lib/server/product";

function CartItemRow({
  item,
  onUpdateQuantity,
  onRemove,
}: {
  item: CartItem;
  onUpdateQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  const itemPrice = item.unitPrice + (item.customizationPrice ?? 0);

  return (
    <li className="flex gap-4 py-5 first:pt-0 last:pb-0">
      <ProductImage className="size-16 rounded-lg sm:size-20" name={item.productName} />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 className="font-semibold">{item.productName}</h3>
            <p className="text-muted-foreground">
              {ProductSizeLabels[item.size as keyof typeof ProductSizeLabels]}, {item.color}
            </p>
            {item.imprintName && <p className="text-muted-foreground">Print: {item.imprintName}</p>}
            <p className="text-muted-foreground tabular-nums">
              ${item.unitPrice.toFixed(2)} each
              {!!item.customizationPrice && ` + $${item.customizationPrice.toFixed(2)} print`}
            </p>
          </div>
          <p className="font-semibold tabular-nums">${(itemPrice * item.quantity).toFixed(2)}</p>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center">
            <Button
              aria-label={`Decrease Quantity of ${item.productName}`}
              disabled={item.quantity <= 1}
              onClick={() => onUpdateQuantity(item.quantity - 1)}
              size="icon-sm"
              variant="outline"
            >
              <Minus />
            </Button>
            <span
              aria-label="Quantity"
              aria-live="polite"
              className="w-10 text-center font-medium tabular-nums"
              role="status"
            >
              {item.quantity}
            </span>
            <Button
              aria-label={`Increase Quantity of ${item.productName}`}
              disabled={item.quantity >= item.maxStock}
              onClick={() => onUpdateQuantity(item.quantity + 1)}
              size="icon-sm"
              variant="outline"
            >
              <Plus />
            </Button>
          </div>
          <Button aria-label={`Remove ${item.productName}`} onClick={onRemove} size="sm" variant="ghost">
            <Trash2 data-icon="inline-start" />
            <span className="max-[22rem]:sr-only">Remove</span>
          </Button>
        </div>
      </div>
    </li>
  );
}

function EmptyCart() {
  return (
    <Empty className="border py-20">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <ShoppingCart />
        </EmptyMedia>
        <EmptyTitle>Your Cart Is Empty</EmptyTitle>
        <EmptyDescription>Pick a product to start with, then add your own print to it.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild>
          <Link hash="products" to="/">
            Browse Products
          </Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}

export const Route = createFileRoute("/(public)/cart")({
  component: CartPage,
  head: () => pageHead("Shopping Cart"),
});

function CartPage() {
  const navigate = useNavigate();
  const { claims } = useAuth();
  const { items, updateQuantity, removeItem, clearCart, getTotal } = useCart();
  const server = useServer();
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const handleCheckout = async () => {
    if (!claims) {
      toast.error("Sign In to Continue", {
        description: "You need an account to place an order.",
      });
      navigate({ to: "/auth" });
      return;
    }

    if (items.length === 0) {
      toast.error("Cart is empty", {
        description: "Add some items to your cart before checking out.",
      });
      return;
    }

    setIsCheckingOut(true);

    try {
      const orderItems = items.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
        imprintId: item.imprintId,
      }));

      await server.api.order.createOrder({ items: orderItems });

      // Set redirecting flag to prevent showing empty cart
      setIsRedirecting(true);

      // Clear cart and redirect immediately to orders page
      clearCart();

      toast.success("Order placed", {
        description: "Your order has been created and is pending payment.",
      });

      // Use replace to prevent going back to cart page
      navigate({ to: "/orders", replace: true });
    } catch (error) {
      console.error("Checkout failed:", error);
      toast.error("Checkout failed", {
        description: error instanceof Error ? error.message : "Something went wrong. Please try again.",
      });
    } finally {
      setIsCheckingOut(false);
    }
  };

  const total = getTotal();
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pt-6 pb-16 [view-transition-name:content] sm:px-6 md:pt-10 lg:px-8">
        <div className="flex flex-col items-start gap-1">
          <Button asChild className="mb-2 -ml-2" size="sm" variant="ghost">
            <Link hash="products" to="/">
              <ArrowLeft data-icon="inline-start" />
              Continue Shopping
            </Link>
          </Button>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Shopping Cart</h1>
          {itemCount > 0 && (
            <p className="text-muted-foreground">
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </p>
          )}
        </div>

        {items.length === 0 && !isRedirecting ? (
          <EmptyCart />
        ) : isRedirecting ? (
          <div className="flex items-center justify-center gap-3 py-20 text-muted-foreground">
            <Spinner className="size-5" />
            <p>Opening your orders…</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3 lg:gap-8">
            {/* Cart Items */}
            <div className="lg:col-span-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>
                    <h2>Items</h2>
                  </CardTitle>
                  <Button onClick={() => setConfirmClearOpen(true)} size="sm" variant="ghost">
                    Clear All
                  </Button>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y">
                    {items.map((item) => (
                      <CartItemRow
                        item={item}
                        key={`${item.variantId}-${item.imprintId || "no-imprint"}`}
                        onRemove={() => removeItem(item.variantId, item.imprintId)}
                        onUpdateQuantity={(qty) => updateQuantity(item.variantId, qty, item.imprintId)}
                      />
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>

            {/* Order Summary */}
            <div className="lg:sticky lg:top-24">
              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>Order Summary</h2>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>${total.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Shipping</span>
                    <span>Free</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between text-lg font-bold">
                    <span>Total</span>
                    <span>${total.toFixed(2)}</span>
                  </div>
                </CardContent>
                <CardFooter>
                  <Button
                    className="h-11 w-full"
                    disabled={isCheckingOut || items.length === 0}
                    onClick={handleCheckout}
                  >
                    {isCheckingOut && <Spinner data-icon="inline-start" />}
                    {isCheckingOut ? "Placing Order…" : "Complete Order"}
                  </Button>
                </CardFooter>
              </Card>

              {!claims && (
                <p className="mt-4 text-center text-sm text-muted-foreground">
                  <Link className="font-medium text-foreground underline underline-offset-4" to="/auth">
                    Sign in
                  </Link>{" "}
                  to complete your order.
                </p>
              )}
            </div>
          </div>
        )}
      </main>
      <ConfirmDialog
        action="Clear Cart"
        description="This removes every item from your cart. This cannot be undone."
        onConfirm={() => {
          clearCart();
          setConfirmClearOpen(false);
        }}
        onOpenChange={setConfirmClearOpen}
        open={confirmClearOpen}
        title="Clear Your Cart?"
      />
    </>
  );
}
