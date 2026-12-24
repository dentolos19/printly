import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { toast } from "sonner";

import { type ProductResponse, ProductSizeLabels, type ProductVariantResponse } from "#/lib/server/product";

export type CartItem = {
  variantId: string;
  productId: string;
  productName: string;
  size: number;
  color: string;
  quantity: number;
  unitPrice: number;
  maxStock: number;
  // Optional imprint for customized products
  imprintId?: string | null;
  imprintName?: string | null;
  customizationPrice?: number;
};

type CartImprint = { id: string; name: string; customizationPrice: number };

type CartContextType = {
  items: CartItem[];
  addItem: (product: ProductResponse, variant: ProductVariantResponse, quantity: number, imprint?: CartImprint) => void;
  removeItem: (variantId: string, imprintId?: string | null) => void;
  updateQuantity: (variantId: string, quantity: number, imprintId?: string | null) => void;
  clearCart: () => void;
  getTotal: () => number;
  getItemCount: () => number;
};

const CartContext = createContext<CartContextType>({
  items: [],
  addItem: () => {},
  removeItem: () => {},
  updateQuantity: () => {},
  clearCart: () => {},
  getTotal: () => 0,
  getItemCount: () => 0,
});

export function useCart() {
  return useContext(CartContext);
}

/** A product with a design on it is another item than the same product without one. */
const isSameItem = (item: CartItem, variantId: string, imprintId?: string | null) =>
  item.variantId === variantId && (item.imprintId ?? null) === (imprintId ?? null);

const CART_STORAGE_KEY = "printly-cart";

export default function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  // Load cart from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(CART_STORAGE_KEY);
      if (stored) {
        setItems(JSON.parse(stored));
      }
    } catch (error) {
      console.error("Failed to load cart from storage:", error);
    }
    setIsHydrated(true);
  }, []);

  // Save cart to localStorage whenever it changes
  useEffect(() => {
    if (isHydrated) {
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
      } catch (error) {
        console.error("Failed to save cart to storage:", error);
      }
    }
  }, [items, isHydrated]);

  const addItem = (
    product: ProductResponse,
    variant: ProductVariantResponse,
    quantity: number,
    imprint?: CartImprint,
  ) => {
    const stock = variant.inventory?.quantity ?? 0;
    const variantName = `${product.name} (${ProductSizeLabels[variant.size]}, ${variant.color})`;

    if (stock <= 0) {
      toast.error("Out of stock", { description: `${variantName} is currently out of stock.` });
      return;
    }

    const existing = items.find((item) => isSameItem(item, variant.id, imprint?.id));
    const inCart = existing?.quantity ?? 0;
    const total = inCart + quantity;

    if (total > stock) {
      const alreadyInCart = existing ? ` You already have ${inCart} in your cart.` : "";
      toast.error("Not enough stock", { description: `Only ${stock} items available.${alreadyInCart}` });
      return;
    }

    if (existing) {
      setItems(items.map((item) => (item === existing ? { ...item, quantity: total } : item)));
      const name = imprint ? `${product.name} with "${imprint.name}"` : product.name;
      toast.success("Cart updated", { description: `${name} quantity increased to ${total}.` });
      return;
    }

    setItems([
      ...items,
      {
        variantId: variant.id,
        productId: product.id,
        productName: product.name,
        size: variant.size,
        color: variant.color,
        quantity,
        unitPrice: product.basePrice,
        maxStock: stock,
        ...(imprint && {
          imprintId: imprint.id,
          imprintName: imprint.name,
          customizationPrice: imprint.customizationPrice,
        }),
      },
    ]);
    toast.success("Added to cart", {
      description: imprint
        ? `${product.name} with "${imprint.name}" customization added to your cart.`
        : `${variantName} added to your cart.`,
    });
  };

  const removeItem = (variantId: string, imprintId?: string | null) => {
    const item = items.find((item) => isSameItem(item, variantId, imprintId));
    if (!item) return;

    setItems(items.filter((other) => other !== item));
    const name = item.imprintName ? `${item.productName} with "${item.imprintName}"` : item.productName;
    toast.success("Removed from cart", { description: `${name} removed from your cart.` });
  };

  const updateQuantity = (variantId: string, quantity: number, imprintId?: string | null) => {
    if (quantity <= 0) {
      removeItem(variantId, imprintId);
      return;
    }

    const existing = items.find((item) => isSameItem(item, variantId, imprintId));
    if (!existing) return;
    if (quantity > existing.maxStock) {
      toast.error("Not enough stock", { description: `Only ${existing.maxStock} items available.` });
      return;
    }

    setItems(items.map((item) => (item === existing ? { ...item, quantity } : item)));
  };

  const clearCart = () => {
    setItems([]);
    toast.success("Cart cleared", {
      description: "All items have been removed from your cart.",
    });
  };

  const getTotal = () => {
    return items.reduce((total, item) => {
      const itemPrice = item.unitPrice + (item.customizationPrice ?? 0);
      return total + itemPrice * item.quantity;
    }, 0);
  };

  const getItemCount = () => {
    return items.reduce((count, item) => count + item.quantity, 0);
  };

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        getTotal,
        getItemCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
