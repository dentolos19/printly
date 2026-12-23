import { Magnet, Maximize2, Redo2, Undo2, ZoomIn, ZoomOut } from "lucide-react";

import { Button } from "#/components/ui/button";
import { Separator } from "#/components/ui/separator";
import { Slider } from "#/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { cn } from "#/lib/utils";

import { useDesigner } from "./hooks";

type StatusBarProps = {
  className?: string;
};

export function StatusBar({ className }: StatusBarProps) {
  const { canvasSize, fitToScreen, zoom, setZoom, canUndo, canRedo, undo, redo, snappingEnabled, setSnappingEnabled } =
    useDesigner();

  function handleZoomIn() {
    setZoom(Math.min(zoom * 1.25, 3));
  }

  function handleZoomOut() {
    setZoom(Math.max(zoom / 1.25, 0.05));
  }

  function handleZoomSlider(value: number[]) {
    setZoom(value[0]);
  }

  return (
    <div
      className={cn(
        "flex min-h-9 shrink-0 items-center justify-between border-t bg-background px-1 md:px-3",
        className,
      )}
    >
      {/* Left section - Document info */}
      <div className="flex items-center gap-3 text-xs text-muted-foreground max-md:hidden">
        <span>
          {canvasSize.width} × {canvasSize.height} px
        </span>
      </div>

      {/* Center section - Zoom controls */}
      <div className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              aria-label="Zoom Out"
              disabled={zoom <= 0.05}
              onClick={handleZoomOut}
              size="icon-sm"
              type={"button"}
              variant={"ghost"}
            >
              <ZoomOut />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Zoom Out</TooltipContent>
        </Tooltip>

        <div className="flex w-24 items-center gap-2 max-md:hidden">
          <Slider
            aria-label="Zoom"
            className={"flex-1"}
            max={3}
            min={0.05}
            onValueChange={handleZoomSlider}
            step={0.05}
            value={[zoom]}
          />
        </div>

        <span className={"w-10 text-center text-xs text-muted-foreground tabular-nums"}>{Math.round(zoom * 100)}%</span>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              aria-label="Zoom In"
              disabled={zoom >= 3}
              onClick={handleZoomIn}
              size="icon-sm"
              type={"button"}
              variant={"ghost"}
            >
              <ZoomIn />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Zoom In</TooltipContent>
        </Tooltip>
      </div>

      {/* Right section - Undo/Redo/Reset */}
      <div className={"flex items-center gap-1"}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              aria-label="Snap"
              aria-pressed={snappingEnabled}
              onClick={() => setSnappingEnabled(!snappingEnabled)}
              size={"sm"}
              type={"button"}
              variant={snappingEnabled ? "secondary" : "ghost"}
            >
              <Magnet data-icon="inline-start" />
              <span className="max-md:hidden">Snap</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Snap to canvas and nearby elements</TooltipContent>
        </Tooltip>

        <Separator className="mx-1 h-4! max-md:hidden" orientation="vertical" />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              aria-label="Undo"
              disabled={!canUndo}
              onClick={undo}
              size="icon-sm"
              type={"button"}
              variant={"ghost"}
            >
              <Undo2 />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Undo (Ctrl+Z)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              aria-label="Redo"
              disabled={!canRedo}
              onClick={redo}
              size="icon-sm"
              type={"button"}
              variant={"ghost"}
            >
              <Redo2 />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Redo (Ctrl+Y)</TooltipContent>
        </Tooltip>

        <Separator className="mx-1 h-4! max-md:hidden" orientation="vertical" />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button aria-label="Fit to Screen" onClick={fitToScreen} size="icon-sm" type={"button"} variant={"ghost"}>
              <Maximize2 />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Fit to Screen</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
