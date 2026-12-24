import { MoreVertical } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "#/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "#/components/ui/dropdown-menu";

/**
 * Shows something the person has saved. `title` is the card's one link or button: give it `libraryCardAction` as its
 * class so that all of the card opens it.
 */
export function LibraryCard({
  badge,
  details,
  image,
  menu,
  name,
  title,
}: {
  badge?: ReactNode;
  details: ReactNode[];
  image: ReactNode;
  menu: ReactNode;
  name: string;
  title: ReactNode;
}) {
  return (
    <li className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl bg-card text-sm shadow-xs ring-1 ring-foreground/10 transition-shadow hover:shadow-md">
      <div className="relative flex aspect-square items-center justify-center overflow-hidden border-b bg-muted text-muted-foreground">
        {image}
        {badge && <div className="absolute top-2 left-2">{badge}</div>}
      </div>
      <div className="flex items-start gap-1 p-3 pr-1.5">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="truncate font-medium" title={name}>
            {title}
          </h2>
          <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
            {details.map((detail, index) => (
              <span key={index}>{detail}</span>
            ))}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button aria-label={`Actions for ${name}`} className="relative" size="icon-sm" variant="ghost">
              <MoreVertical />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">{menu}</DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
}

export const libraryCardAction =
  "outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset";
