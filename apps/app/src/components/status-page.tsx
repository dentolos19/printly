import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "#/components/ui/empty";
import { cn } from "#/lib/utils";

/** Replaces a page that cannot be shown, and says what to do next. */
export function StatusPage({
  children,
  className,
  description,
  icon: Icon,
  title,
  ...props
}: Omit<ComponentProps<"main">, "title"> & {
  children: ReactNode;
  description: string;
  icon: LucideIcon;
  title: string;
}) {
  return (
    <main className={cn("flex min-h-dvh items-center justify-center p-4", className)} {...props}>
      <Empty className="max-w-md flex-none p-0">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon />
          </EmptyMedia>
          <EmptyTitle>
            <h1 className="text-2xl font-bold">{title}</h1>
          </EmptyTitle>
          <EmptyDescription>{description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>{children}</EmptyContent>
      </Empty>
    </main>
  );
}
