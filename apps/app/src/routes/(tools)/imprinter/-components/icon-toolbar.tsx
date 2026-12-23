import { Image, type LucideIcon, Shirt, SlidersHorizontal, Sparkles, Type } from "lucide-react";

import { Button } from "#/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { useIsMobile } from "#/hooks/use-mobile";
import { cn } from "#/lib/utils";

import { useImprinter } from "./hooks/use-imprinter";

const PANEL_TOOLS: {
  icon: LucideIcon;
  label: string;
  view: "designs" | "assets" | "templates" | "products";
}[] = [
  { icon: Shirt, label: "Products", view: "products" },
  { icon: Sparkles, label: "Designs", view: "designs" },
  { icon: Image, label: "Assets", view: "assets" },
];

type IconToolbarProps = {
  className?: string;
};

export function IconToolbar({ className }: IconToolbarProps) {
  const { activeTool, leftPanelView, rightPanelOpen, setActiveTool, setLeftPanelView, setRightPanelOpen } =
    useImprinter();
  const isMobile = useIsMobile();

  function handlePanelToggle(view: "designs" | "assets" | "templates" | "products") {
    setLeftPanelView(leftPanelView === view ? null : view);
    // A phone has room for one panel at a time
    if (isMobile) setRightPanelOpen(false);
  }

  function handleTextToggle() {
    setActiveTool(activeTool === "text" ? "select" : "text");
    if (!isMobile) return;
    setLeftPanelView(null);
    setRightPanelOpen(false);
  }

  function handlePropertiesToggle() {
    setRightPanelOpen(!rightPanelOpen);
    if (isMobile) setLeftPanelView(null);
  }

  function renderButton(label: string, Icon: LucideIcon, isActive: boolean, onClick: () => void) {
    return (
      <Tooltip key={label}>
        <TooltipTrigger asChild>
          <Button
            aria-label={label}
            aria-pressed={isActive}
            className={cn(
              "max-md:h-auto max-md:flex-1 max-md:flex-col max-md:gap-0.5 max-md:py-1 md:size-10 md:[&_svg]:size-5!",
              isActive && "bg-accent text-accent-foreground",
            )}
            onClick={onClick}
            variant="ghost"
          >
            <Icon />
            <span className="text-xs md:hidden">{label}</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent side={isMobile ? "top" : "right"}>{label}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div
      aria-label="Tools"
      className={cn(
        "flex shrink-0 items-center gap-1 bg-background p-1 max-md:border-t md:w-13 md:flex-col md:border-r md:py-2",
        className,
      )}
      role="toolbar"
    >
      {PANEL_TOOLS.map(({ icon, label, view }) =>
        renderButton(label, icon, leftPanelView === view, () => handlePanelToggle(view)),
      )}
      {renderButton("Text", Type, activeTool === "text", handleTextToggle)}
      {renderButton("Properties", SlidersHorizontal, rightPanelOpen, handlePropertiesToggle)}
    </div>
  );
}
