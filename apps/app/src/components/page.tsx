import { ArrowLeftIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { Button } from "#/components/ui/button";
import { cn } from "#/lib/utils";

const widths = { default: "max-w-7xl", narrow: "max-w-3xl", medium: "max-w-5xl" };

/** Gives every signed-in page the same width and rhythm. The layout around it owns the page's padding. */
export function Page({
  className,
  width = "default",
  ...props
}: ComponentProps<"div"> & { width?: keyof typeof widths }) {
  return <div className={cn("mx-auto flex w-full flex-col gap-6 pb-20", widths[width], className)} {...props} />;
}

export function PageHeader({
  actions,
  badge,
  description,
  onBack,
  title,
}: {
  actions?: ReactNode;
  badge?: ReactNode;
  description?: ReactNode;
  onBack?: () => void;
  title: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
      <div className="flex min-w-0 items-start gap-2">
        {onBack && (
          <Button aria-label="Back" className="-ml-2 shrink-0" onClick={onBack} size="icon" variant="ghost">
            <ArrowLeftIcon />
          </Button>
        )}
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-balance wrap-anywhere md:text-3xl">{title}</h1>
            {badge}
          </div>
          {description && <p className="text-sm text-pretty text-muted-foreground md:text-base">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
