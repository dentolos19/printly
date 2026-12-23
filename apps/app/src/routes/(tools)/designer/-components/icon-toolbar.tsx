import {
  Circle,
  Image,
  Layers,
  Minus,
  MousePointer2,
  PenTool,
  Shapes,
  Smile,
  Sparkles,
  Square,
  Triangle,
  Type,
} from "lucide-react";

import { Button } from "#/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { useIsMobile } from "#/hooks/use-mobile";
import { cn } from "#/lib/utils";
import { useDesigner } from "#/routes/(tools)/designer/-components/hooks";
import type { ToolType } from "#/routes/(tools)/designer/-types";

type ToolItem = {
  id: ToolType;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  shortcut?: string;
};

const TOOLS: ToolItem[] = [
  { id: "select", icon: MousePointer2, label: "Select", shortcut: "Alt+V" },
  { id: "rectangle", icon: Square, label: "Rectangle", shortcut: "Alt+R" },
  { id: "circle", icon: Circle, label: "Circle", shortcut: "Alt+C" },
  { id: "triangle", icon: Triangle, label: "Triangle", shortcut: "Alt+T" },
  { id: "line", icon: Minus, label: "Line", shortcut: "Alt+L" },
  { id: "text", icon: Type, label: "Text", shortcut: "Alt+X" },
];

const SECONDARY_TOOLS: ToolItem[] = [
  { id: "shapes", icon: Shapes, label: "Shapes", shortcut: "Alt+S" },
  { id: "stickers", icon: Smile, label: "Stickers", shortcut: "Alt+K" },
  { id: "assets", icon: Image, label: "Assets", shortcut: "Alt+I" },
  { id: "ai-generator", icon: Sparkles, label: "AI Generator", shortcut: "Alt+A" },
];

const UTILITY_TOOLS: ToolItem[] = [{ id: "draw", icon: PenTool, label: "Draw", shortcut: "Alt+P" }];

type IconToolbarProps = {
  className?: string;
  propertiesOpen: boolean;
  onPropertiesOpenChange: (open: boolean) => void;
};

export function IconToolbar({ className, onPropertiesOpenChange, propertiesOpen }: IconToolbarProps) {
  const isMobile = useIsMobile();
  const { activeTool, setActiveTool, addRectangle, addCircle, addTriangle, addLine, addText, setDrawingMode } =
    useDesigner();

  function handlePropertiesToggle() {
    onPropertiesOpenChange(!propertiesOpen);
    if (isMobile && activeTool !== "draw") setActiveTool("select");
  }

  function handleToolClick(tool: ToolType) {
    // A phone has room for one panel at a time
    if (isMobile) onPropertiesOpenChange(false);

    if (tool === "draw") {
      setActiveTool(tool);
      setDrawingMode(true);
      return;
    }

    if (activeTool === "draw") {
      setDrawingMode(false);
    }

    setActiveTool(tool);

    switch (tool) {
      case "rectangle":
        addRectangle();
        setActiveTool("select");
        break;
      case "circle":
        addCircle();
        setActiveTool("select");
        break;
      case "triangle":
        addTriangle();
        setActiveTool("select");
        break;
      case "line":
        addLine();
        setActiveTool("select");
        break;
      case "text":
        addText();
        setActiveTool("select");
        break;
    }
  }

  function renderToolButton(tool: ToolItem) {
    const Icon = tool.icon;
    const isActive = activeTool === tool.id;

    return (
      <Tooltip key={tool.id}>
        <TooltipTrigger asChild>
          <Button
            aria-label={tool.label}
            aria-pressed={isActive}
            className="size-10 shrink-0 [&_svg]:size-5!"
            onClick={() => handleToolClick(tool.id)}
            size="icon"
            type="button"
            variant={isActive ? "secondary" : "ghost"}
          >
            <Icon />
          </Button>
        </TooltipTrigger>
        <TooltipContent side={isMobile ? "top" : "right"}>
          <p>
            {tool.label}
            {tool.shortcut && <span className={"ml-2 text-muted-foreground"}>({tool.shortcut})</span>}
          </p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div
      aria-label="Tools"
      className={cn(
        "flex shrink-0 items-center gap-1 overflow-auto bg-background p-1 max-md:border-t md:w-13 md:flex-col md:border-r md:py-2",
        className,
      )}
      role="toolbar"
    >
      {TOOLS.map(renderToolButton)}
      <Divider />
      {SECONDARY_TOOLS.map(renderToolButton)}
      <Divider />
      {UTILITY_TOOLS.map(renderToolButton)}
      <Divider />
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            aria-label="Layers and Properties"
            aria-pressed={propertiesOpen}
            className={cn(
              "size-10 shrink-0 max-md:sticky max-md:right-0 [&_svg]:size-5!",
              !propertiesOpen && "max-md:bg-background",
            )}
            onClick={handlePropertiesToggle}
            size="icon"
            type="button"
            variant={propertiesOpen ? "secondary" : "ghost"}
          >
            <Layers />
          </Button>
        </TooltipTrigger>
        <TooltipContent side={isMobile ? "top" : "right"}>Layers and Properties</TooltipContent>
      </Tooltip>
    </div>
  );
}

function Divider() {
  return <div aria-hidden className="shrink-0 bg-border max-md:mx-1 max-md:h-6 max-md:w-px md:my-1 md:h-px md:w-8" />;
}
