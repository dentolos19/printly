import { Link } from "@tanstack/react-router";

import { ProductImage } from "#/components/product-image";
import type { OrderItemResponse } from "#/lib/server/order";
import { ProductSizeLabels } from "#/lib/server/product";

/** One line of an order. Wrap a list of these in a `ul`. */
export function OrderItemRow({ item, showIds = false }: { item: OrderItemResponse; showIds?: boolean }) {
  return (
    <li className="flex gap-4 py-4 first:pt-0 last:pb-0">
      <ProductImage className="size-16 rounded-lg sm:size-20" name={item.productName} src={item.productImageUrl} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
        <div className="flex items-baseline justify-between gap-4 text-base">
          <h3 className="font-medium wrap-anywhere">{item.productName}</h3>
          <span className="font-medium tabular-nums">${item.subtotal.toFixed(2)}</span>
        </div>
        <p className="text-muted-foreground">
          {[ProductSizeLabels[item.size as keyof typeof ProductSizeLabels], item.color].filter(Boolean).join(", ")}
        </p>
        <p className="text-muted-foreground tabular-nums">
          {item.quantity} × ${item.unitPrice.toFixed(2)}
          {item.customizationPrice > 0 && ` + $${item.customizationPrice.toFixed(2)} customization`}
        </p>
        {item.imprintId && (
          <Link
            className="w-fit rounded-sm py-1 font-medium underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            params={{ id: item.imprintId }}
            to="/imprinter/$id"
          >
            {item.imprintName || "View Design"}
          </Link>
        )}
        {showIds && (
          <p className="font-mono text-xs text-muted-foreground">
            Variant {item.variantId.slice(0, 8)}
            {item.imprintId && `, imprint ${item.imprintId.slice(0, 8)}`}
          </p>
        )}
      </div>
    </li>
  );
}
