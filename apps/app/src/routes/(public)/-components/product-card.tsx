import { ProductImage } from "#/components/product-image";
import { Badge } from "#/components/ui/badge";
import type { ProductResponse } from "#/lib/server/product";

const count = (amount: number, noun: string) => `${amount} ${noun}${amount === 1 ? "" : "s"}`;

export function ProductCard({ product, onClick }: { product: ProductResponse; onClick: () => void }) {
  const isInStock = product.variants.some((variant) => (variant.inventory?.quantity ?? 0) > 0);
  const sizes = new Set(product.variants.map((variant) => variant.size)).size;
  const colors = new Set(product.variants.map((variant) => variant.color)).size;
  const image = product.variants.find((variant) => variant.imageUrl)?.imageUrl ?? product.imageUrl;

  return (
    <article className="group relative flex animate-in flex-col gap-3 duration-300 fade-in slide-in-from-bottom-2">
      <ProductImage
        className="rounded-xl transition-colors group-hover:bg-foreground/10"
        name={product.name}
        src={image}
      />
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="font-semibold">
            <button
              className="text-left outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring"
              onClick={onClick}
              type="button"
            >
              {product.name}
            </button>
          </h3>
          <p className="tabular-nums">From ${product.basePrice.toFixed(2)}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          {count(sizes, "size")}, {count(colors, "color")}
        </p>
        <Badge className="mt-1" variant={isInStock ? "secondary" : "outline"}>
          {isInStock ? "In Stock" : "Out of Stock"}
        </Badge>
      </div>
    </article>
  );
}
