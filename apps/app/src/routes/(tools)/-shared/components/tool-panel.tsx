import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, type ReactNode, useState } from "react";

import { Button } from "#/components/ui/button";
import { ScrollArea } from "#/components/ui/scroll-area";
import { cn } from "#/lib/utils";

const MIN_WIDTH = 200;
const MAX_WIDTH = 500;

type ToolPanelProps = {
  children: ReactNode;
  defaultWidth?: number;
  side: "left" | "right";
  title: string;
  onClose: () => void;
};

/** Sits beside the canvas and can be resized. Phones have no room beside it, so it covers the lower half instead. */
export function ToolPanel({ children, defaultWidth = 272, onClose, side, title }: ToolPanelProps) {
  const [width, setWidth] = useState(defaultWidth);
  const CloseIcon = side === "left" ? ChevronLeftIcon : ChevronRightIcon;

  const resize = (next: number) => setWidth(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, next)));

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const panel = event.currentTarget.parentElement!.getBoundingClientRect();
    resize(side === "left" ? event.clientX - panel.left : panel.right - event.clientX);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    event.stopPropagation();
    const grows = (event.key === "ArrowRight") === (side === "left");
    resize(width + (grows ? 16 : -16));
  };

  return (
    <aside
      aria-label={title}
      className={cn(
        "relative flex shrink-0 flex-col bg-background max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:z-20 max-md:h-[55%] max-md:border-t max-md:shadow-lg md:h-full md:w-(--panel-width)",
        side === "left" ? "md:border-r" : "md:border-l",
      )}
      style={{ "--panel-width": `${width}px` } as React.CSSProperties}
    >
      <div className="flex h-11 shrink-0 items-center justify-between border-b pr-1.5 pl-3">
        <h2 className="text-sm font-medium">{title}</h2>
        <Button aria-label={`Close ${title}`} onClick={onClose} size="icon-sm" variant="ghost">
          <CloseIcon className={side === "left" ? "max-md:-rotate-90" : "max-md:rotate-90"} />
        </Button>
      </div>
      <ScrollArea className="h-0 flex-1">{children}</ScrollArea>
      <div
        aria-label={`Resize ${title}`}
        aria-orientation="vertical"
        aria-valuemax={MAX_WIDTH}
        aria-valuemin={MIN_WIDTH}
        aria-valuenow={width}
        className={cn(
          "absolute inset-y-0 w-1 cursor-ew-resize touch-none transition-colors outline-none hover:bg-ring focus-visible:bg-ring active:bg-ring max-md:hidden",
          side === "left" ? "right-0" : "left-0",
        )}
        onKeyDown={handleKeyDown}
        onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={handlePointerMove}
        role="separator"
        tabIndex={0}
      />
    </aside>
  );
}
