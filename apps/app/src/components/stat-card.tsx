import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Skeleton } from "#/components/ui/skeleton";
import { cn } from "#/lib/utils";

export type Stat = { href?: string; icon?: LucideIcon; label: string; note?: string; value: ReactNode };

const columns: Record<number, string> = {
  3: "grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
  5: "grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 max-sm:[&>*:last-child]:col-span-2 sm:max-xl:[&>*:last-child]:col-span-2",
  7: "grid-cols-2 sm:grid-cols-4 2xl:grid-cols-7 [&>*:last-child]:col-span-2 2xl:[&>*:last-child]:col-span-1",
};

/** Splits a link such as `/orders?status=paid`, because the router takes the search apart from the path. */
function toLink(href: string) {
  const [to, query] = href.split("?");
  return { search: Object.fromEntries(new URLSearchParams(query)), to };
}

/** Shows related numbers as one panel, so a phone fits them all above the content they summarize. */
export function StatGroup({
  className,
  loading = false,
  stats,
}: {
  className?: string;
  loading?: boolean;
  stats: Stat[];
}) {
  return (
    <dl
      aria-busy={loading}
      className={cn(
        "grid gap-px overflow-hidden rounded-xl bg-border shadow-xs ring-1 ring-foreground/10",
        columns[stats.length] ?? columns[4],
        className,
      )}
    >
      {stats.map(({ href, icon: Icon, label, note, value }) => (
        <div
          className={cn(
            "relative flex min-w-0 flex-col gap-1 bg-card p-4 md:p-5",
            href && "transition-colors hover:bg-muted",
          )}
          key={label}
        >
          <dt className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
            {href ? (
              <Link
                className="outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                {...toLink(href)}
              >
                {label}
              </Link>
            ) : (
              <span>{label}</span>
            )}
            {Icon && <Icon aria-hidden className={cn("size-4 shrink-0", stats.length === 3 && "max-sm:hidden")} />}
          </dt>
          <dd className="text-2xl font-semibold tracking-tight tabular-nums">
            {loading ? <Skeleton className="my-1 h-6 w-16" /> : value}
          </dd>
          {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}
