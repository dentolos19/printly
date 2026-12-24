import { Link } from "@tanstack/react-router";
import { ShoppingCart } from "lucide-react";

import { Button } from "#/components/ui/button";
import { useAuth } from "#/lib/providers/auth";
import { useCart } from "#/lib/providers/cart";

export function CartButton() {
  const { claims } = useAuth();
  const { getItemCount } = useCart();
  const itemCount = getItemCount();

  // Only show cart button when user is logged in
  if (!claims) return null;

  return (
    <Button asChild className="relative" size="icon" variant="ghost">
      <Link to="/cart">
        <ShoppingCart className="h-5 w-5" />
        {itemCount > 0 && (
          <span
            key={itemCount}
            className="absolute -top-1 -right-1 flex h-5 w-5 animate-in items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground duration-200 zoom-in-50"
          >
            {itemCount > 99 ? "99+" : itemCount}
          </span>
        )}
        <span className="sr-only">Cart ({itemCount} items)</span>
      </Link>
    </Button>
  );
}
