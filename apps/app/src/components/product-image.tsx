import { CoffeeIcon, type LucideIcon, PackageIcon, ShirtIcon, ShoppingBagIcon } from "lucide-react";

import { cn } from "#/lib/utils";

const placeholders: [RegExp, LucideIcon][] = [
  [/shirt|tee|hoodie|polo|sweater|jacket/i, ShirtIcon],
  [/mug|cup|tumbler/i, CoffeeIcon],
  [/bag|tote/i, ShoppingBagIcon],
];

/** Shows a product's photo, or an icon for its kind when the catalog has no photo. Fills its container's width. */
export function ProductImage({ className, name, src }: { className?: string; name: string; src?: string | null }) {
  const Placeholder = placeholders.find(([pattern]) => pattern.test(name))?.[1] ?? PackageIcon;

  return (
    <div
      className={cn(
        "relative flex aspect-square w-full shrink-0 items-center justify-center overflow-hidden bg-muted text-muted-foreground",
        className,
      )}
    >
      {src ? (
        <img alt={name} className="absolute inset-0 size-full object-cover" loading="lazy" src={src} />
      ) : (
        <Placeholder aria-hidden className="size-2/5 max-h-24 max-w-24" strokeWidth={1.25} />
      )}
    </div>
  );
}
