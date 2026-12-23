import { FabricImage, type FabricObject, FabricText, filters as imageFilters, Rect } from "fabric";
import {
  AlertTriangle,
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ChevronDown,
  ChevronRight,
  Circle,
  Eye,
  EyeOff,
  FlipHorizontal,
  FlipVertical,
  GripVertical,
  Image,
  Italic,
  Layers,
  Lock,
  type LucideIcon,
  Minus,
  PenSquare,
  RotateCcw,
  Settings,
  Sliders,
  Square,
  Strikethrough,
  Trash2,
  Triangle,
  Type,
  Underline,
  Unlock,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

import { Button } from "#/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "#/components/ui/collapsible";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Separator } from "#/components/ui/separator";
import { Slider } from "#/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { cn } from "#/lib/utils";
import { ToolPanel } from "#/routes/(tools)/-shared/components/tool-panel";
import { BLEND_MODES, type BlendMode, type LayerItem } from "#/routes/(tools)/designer/-types";

import { ColorPicker } from "../color-picker";
import { useDesigner } from "../hooks";

export function RightPanel({ onClose }: { onClose: () => void }) {
  const [layersOpen, setLayersOpen] = useState(true);
  const [propertiesOpen, setPropertiesOpen] = useState(true);
  const [adjustmentsOpen, setAdjustmentsOpen] = useState(false);

  return (
    <ToolPanel defaultWidth={288} onClose={onClose} side="right" title="Layers and Properties">
      <PanelSection icon={Layers} onOpenChange={setLayersOpen} open={layersOpen} title="Layers">
        <LayersSection />
      </PanelSection>
      <Separator />
      <PanelSection icon={Settings} onOpenChange={setPropertiesOpen} open={propertiesOpen} title="Properties">
        <PropertiesSection />
      </PanelSection>
      <Separator />
      <PanelSection icon={Sliders} onOpenChange={setAdjustmentsOpen} open={adjustmentsOpen} title="Adjustments">
        <AdjustmentsSection />
      </PanelSection>
    </ToolPanel>
  );
}

function PanelSection({
  children,
  icon: Icon,
  onOpenChange,
  open,
  title,
}: {
  children: ReactNode;
  icon: LucideIcon;
  open: boolean;
  title: string;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Collapsible onOpenChange={onOpenChange} open={open}>
      <CollapsibleTrigger className="flex w-full items-center gap-2 px-3 py-2 outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset pointer-coarse:py-3">
        <Icon className="size-4" />
        <span className="flex-1 text-left text-sm font-medium">{title}</span>
        {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}

// ============================================================================
// Layers Section
// ============================================================================

function LayersSection() {
  const { canvas, layers, selectedObjects, saveHistory, renameLayer, deleteSelected } = useDesigner();
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

  function startRenaming(layer: LayerItem) {
    setEditingLayerId(layer.id);
    setEditingName(layer.name);
  }

  function commitRenaming(layer: LayerItem) {
    const trimmedName = editingName.trim();
    if (trimmedName && trimmedName !== layer.name) {
      renameLayer(layer.id, trimmedName);
    }
    setEditingLayerId(null);
    setEditingName("");
  }

  function cancelRenaming() {
    setEditingLayerId(null);
    setEditingName("");
  }

  function handleLayerClick(layer: LayerItem) {
    if (!canvas || layer.locked) return;

    canvas.discardActiveObject();
    canvas.setActiveObject(layer.object);
    canvas.renderAll();
  }

  function handleVisibilityToggle(layer: LayerItem, e: React.MouseEvent) {
    e.stopPropagation();
    if (!canvas) return;

    layer.object.set({ visible: !layer.visible });
    canvas.renderAll();
    saveHistory();
  }

  function handleLockToggle(layer: LayerItem, e: React.MouseEvent) {
    e.stopPropagation();
    if (!canvas) return;

    const isLocked = !layer.locked;
    layer.object.set({
      selectable: !isLocked,
      evented: !isLocked,
    });

    if (isLocked && selectedObjects.includes(layer.object)) {
      canvas.discardActiveObject();
    }

    canvas.renderAll();
    saveHistory();
  }

  function isSelected(layer: LayerItem) {
    return selectedObjects.some((obj) => obj === layer.object);
  }

  const selectedLayer = layers.find((layer) => selectedObjects.includes(layer.object));

  function getLayerIcon(type: string) {
    switch (type) {
      case "textbox":
      case "text":
      case "i-text":
        return Type;
      case "rect":
        return Square;
      case "circle":
        return Circle;
      case "triangle":
        return Triangle;
      case "line":
        return Minus;
      case "image":
        return Image;
      case "group":
        return Layers;
      default:
        return Square;
    }
  }

  function handleDragStart(e: React.DragEvent<HTMLDivElement>, index: number) {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", index.toString());
  }

  function handleDragEnd() {
    setDraggedIndex(null);
    setDragOverIndex(null);
  }

  function handleDragOver(e: React.DragEvent<HTMLDivElement>, index: number) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (draggedIndex !== null && draggedIndex !== index) {
      setDragOverIndex(index);
    }
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>, dropIndex: number) {
    e.preventDefault();

    if (draggedIndex === null || draggedIndex === dropIndex || !canvas) {
      handleDragEnd();
      return;
    }

    const canvasObjects = canvas.getObjects();
    const totalObjects = canvasObjects.length;
    const fromCanvasIndex = totalObjects - 1 - draggedIndex;
    const toCanvasIndex = totalObjects - 1 - dropIndex;

    const draggedObject = canvasObjects[fromCanvasIndex];
    if (!draggedObject) {
      handleDragEnd();
      return;
    }

    canvas.remove(draggedObject);
    const objectsAfterRemoval = canvas.getObjects();
    const insertIndex = Math.min(toCanvasIndex, objectsAfterRemoval.length);
    canvas.insertAt(insertIndex, draggedObject);
    canvas.renderAll();

    saveHistory();
    handleDragEnd();
  }

  if (layers.length === 0) {
    return (
      <div className={"flex flex-col items-center justify-center py-8 text-center"}>
        <Layers className={"h-10 w-10 text-muted-foreground/50"} />
        <p className={"mt-2 text-sm text-muted-foreground"}>No Layers Yet</p>
        <p className={"text-xs text-muted-foreground"}>Add a shape, text, or an image.</p>
      </div>
    );
  }

  return (
    <div className={"flex flex-col"}>
      {/* Rename/Delete buttons */}
      <div className={"flex items-center gap-1 px-3 py-1"}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              aria-label="Rename Layer"
              className={"h-7 w-7"}
              disabled={!selectedLayer}
              onClick={() => selectedLayer && startRenaming(selectedLayer)}
              size={"icon"}
              type={"button"}
              variant={"ghost"}
            >
              <PenSquare className={"h-4 w-4"} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Rename Selected</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              aria-label="Delete"
              className={"h-7 w-7"}
              disabled={selectedObjects.length === 0}
              onClick={deleteSelected}
              size={"icon"}
              type={"button"}
              variant={"ghost"}
            >
              <Trash2 className={"h-4 w-4"} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Delete Selected</TooltipContent>
        </Tooltip>
      </div>

      {/* Layer list */}
      <div className={"flex flex-col"}>
        {layers.map((layer, index) => {
          const Icon = getLayerIcon(layer.type);
          const selected = isSelected(layer);

          return (
            <div
              className={cn(
                "group flex cursor-pointer items-center gap-2 px-3 py-1.5",
                "transition-colors hover:bg-accent",
                selected && "bg-accent",
                dragOverIndex === index && "border-t-2 border-primary",
                draggedIndex === index && "opacity-50",
              )}
              draggable
              key={layer.id}
              onClick={() => handleLayerClick(layer)}
              onDragEnd={handleDragEnd}
              onDragLeave={() => setDragOverIndex(null)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDragStart={(e) => handleDragStart(e, index)}
              onDrop={(e) => handleDrop(e, index)}
            >
              <GripVertical className={"h-3 w-3 cursor-grab text-muted-foreground opacity-0 group-hover:opacity-100"} />

              {/* Visibility toggle */}
              <button
                aria-label={`${layer.visible ? "Hide" : "Show"} ${layer.name}`}
                className="rounded p-1 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:p-3"
                onClick={(e) => handleVisibilityToggle(layer, e)}
                type={"button"}
              >
                {layer.visible ? (
                  <Eye className={"h-3.5 w-3.5 text-muted-foreground"} />
                ) : (
                  <EyeOff className={"h-3.5 w-3.5 text-muted-foreground"} />
                )}
              </button>

              {/* Layer icon and name */}
              <Icon className={"h-4 w-4 text-muted-foreground"} />
              {editingLayerId === layer.id ? (
                <Input
                  autoFocus
                  className={"h-7 flex-1 text-xs"}
                  onBlur={() => commitRenaming(layer)}
                  onChange={(e) => setEditingName(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === "Enter") {
                      commitRenaming(layer);
                    }
                    if (e.key === "Escape") {
                      cancelRenaming();
                    }
                  }}
                  value={editingName}
                />
              ) : (
                <button
                  aria-pressed={selected}
                  className={cn(
                    "min-w-0 flex-1 truncate rounded text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    !layer.visible && "text-muted-foreground",
                  )}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    startRenaming(layer);
                  }}
                  title={"Double-click to rename"}
                  type="button"
                >
                  {layer.name}
                </button>
              )}

              {/* Lock toggle */}
              <button
                aria-label={`${layer.locked ? "Unlock" : "Lock"} ${layer.name}`}
                className={cn(
                  "rounded p-1 outline-none group-hover:opacity-100 hover:bg-muted focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:p-3 pointer-coarse:opacity-100",
                  !layer.locked && "opacity-0",
                )}
                onClick={(e) => handleLockToggle(layer, e)}
                type={"button"}
              >
                {layer.locked ? (
                  <Lock className={"h-3.5 w-3.5 text-muted-foreground"} />
                ) : (
                  <Unlock className={"h-3.5 w-3.5 text-muted-foreground"} />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// Properties Section
// ============================================================================

type ObjectProperties = {
  left: number;
  top: number;
  width: number;
  height: number;
  opacity: number;
  rotation: number;
  blendMode: BlendMode;
  flipX: boolean;
  flipY: boolean;
  // Text properties
  fill?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string | number;
  textAlign?: string;
  lineHeight?: number;
  charSpacing?: number;
  fontStyle?: string;
  underline?: boolean;
  linethrough?: boolean;
  // Shape properties
  stroke?: string;
  strokeWidth?: number;
  strokeDashArray?: number[];
  rx?: number;
  ry?: number;
  // Shadow properties
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
};

const FONT_FAMILIES = [
  "Inter",
  "Arial",
  "Helvetica",
  "Times New Roman",
  "Georgia",
  "Courier New",
  "Verdana",
  "Tahoma",
  "Trebuchet MS",
  "Comic Sans MS",
  "Impact",
  "Roboto",
  "Open Sans",
  "Lato",
  "Montserrat",
  "Playfair Display",
  "Merriweather",
];

const FONT_WEIGHTS = [
  { value: "100", label: "Thin" },
  { value: "200", label: "Extra Light" },
  { value: "300", label: "Light" },
  { value: "400", label: "Normal" },
  { value: "500", label: "Medium" },
  { value: "600", label: "Semi Bold" },
  { value: "700", label: "Bold" },
  { value: "800", label: "Extra Bold" },
  { value: "900", label: "Black" },
];

function PropertiesSection() {
  const { canvas, selectedObjects, saveHistory } = useDesigner();
  const [properties, setProperties] = useState<ObjectProperties | null>(null);

  const selectedObject = selectedObjects[0] as FabricObject | undefined;

  useEffect(() => {
    if (!selectedObject) {
      setProperties(null);
      return;
    }

    const obj = selectedObject;
    const baseProps: ObjectProperties = {
      left: Math.round(obj.left || 0),
      top: Math.round(obj.top || 0),
      width: Math.round((obj.width || 0) * (obj.scaleX || 1)),
      height: Math.round((obj.height || 0) * (obj.scaleY || 1)),
      opacity: Math.round((obj.opacity ?? 1) * 100),
      rotation: Math.round(obj.angle || 0),
      blendMode:
        !obj.globalCompositeOperation || obj.globalCompositeOperation === "source-over"
          ? "normal"
          : (obj.globalCompositeOperation as BlendMode),
      flipX: obj.flipX || false,
      flipY: obj.flipY || false,
    };

    // Add text-specific properties
    if (obj instanceof FabricText) {
      baseProps.fill = (obj.fill as string) || "#000000";
      baseProps.fontFamily = obj.fontFamily || "Inter";
      baseProps.fontSize = obj.fontSize || 48;
      baseProps.fontWeight = obj.fontWeight || "400";
      baseProps.textAlign = obj.textAlign || "left";
      baseProps.lineHeight = obj.lineHeight || 1.16;
      baseProps.charSpacing = obj.charSpacing || 0;
      baseProps.fontStyle = obj.fontStyle || "normal";
      baseProps.underline = obj.underline || false;
      baseProps.linethrough = obj.linethrough || false;
    }

    // Add shape-specific properties
    if (obj.type === "rect" || obj.type === "circle" || obj.type === "triangle" || obj.type === "polygon") {
      baseProps.fill = (obj.fill as string) || "#3b82f6";
      baseProps.stroke = (obj.stroke as string) || "#1d4ed8";
      baseProps.strokeWidth = (obj.strokeWidth as number) ?? 2;
      baseProps.strokeDashArray = (obj.strokeDashArray as number[]) || [];
      if (obj instanceof Rect) {
        baseProps.rx = obj.rx || 0;
        baseProps.ry = obj.ry || 0;
      }
    }

    // Add line-specific properties
    if (obj.type === "line") {
      baseProps.stroke = (obj.stroke as string) || "#000000";
      baseProps.strokeWidth = (obj.strokeWidth as number) || 4;
      baseProps.strokeDashArray = (obj.strokeDashArray as number[]) || [];
    }

    // Add shadow properties for all types
    baseProps.shadowColor = (obj.shadow as { color?: string })?.color || "#000000";
    baseProps.shadowBlur = (obj.shadow as { blur?: number })?.blur || 0;
    baseProps.shadowOffsetX = (obj.shadow as { offsetX?: number })?.offsetX || 0;
    baseProps.shadowOffsetY = (obj.shadow as { offsetY?: number })?.offsetY || 0;

    setProperties(baseProps);
  }, [selectedObject]);

  function updateObject(key: string, value: unknown) {
    if (!canvas || !selectedObject) return;

    if (key === "width") {
      const originalWidth = selectedObject.width || 1;
      selectedObject.set({ scaleX: (value as number) / originalWidth });
    } else if (key === "height") {
      const originalHeight = selectedObject.height || 1;
      selectedObject.set({ scaleY: (value as number) / originalHeight });
    } else if (key === "opacity") {
      selectedObject.set({ opacity: (value as number) / 100 });
    } else if (key === "blendMode") {
      selectedObject.set({
        globalCompositeOperation: value === "normal" ? "source-over" : (value as string),
      });
    } else if (key === "rotation") {
      selectedObject.set({ angle: value as number });
    } else if (key.startsWith("shadow")) {
      const shadow =
        (selectedObject.shadow as { color?: string; blur?: number; offsetX?: number; offsetY?: number }) || {};
      if (key === "shadowColor") shadow.color = value as string;
      else if (key === "shadowBlur") shadow.blur = value as number;
      else if (key === "shadowOffsetX") shadow.offsetX = value as number;
      else if (key === "shadowOffsetY") shadow.offsetY = value as number;
      selectedObject.set({ shadow: shadow });
    } else {
      selectedObject.set({ [key]: value });
    }

    selectedObject.setCoords();
    canvas.renderAll();
  }

  function handlePropertyChange(key: string, value: unknown) {
    updateObject(key, value);
    setProperties((prev) => (prev ? { ...prev, [key]: value } : null));
  }

  function handlePropertyBlur() {
    saveHistory();
  }

  function handleFlip(direction: "horizontal" | "vertical") {
    if (!selectedObject) return;
    const key = direction === "horizontal" ? "flipX" : "flipY";
    const currentValue = selectedObject[key as keyof FabricObject] as boolean;
    handlePropertyChange(key, !currentValue);
    saveHistory();
  }

  function handleStrokeDashChange(value: string) {
    const dashArray = value === "solid" ? [] : value === "dashed" ? [10, 5] : [2, 2];
    handlePropertyChange("strokeDashArray", dashArray);
    saveHistory();
  }

  if (!selectedObject || !properties) {
    return (
      <div className={"flex flex-col items-center justify-center py-8 text-center"}>
        <Square className={"h-10 w-10 text-muted-foreground/50"} />
        <p className={"mt-2 text-sm text-muted-foreground"}>Nothing Selected</p>
        <p className={"text-xs text-muted-foreground"}>Select something on the canvas to change it.</p>
      </div>
    );
  }

  const isText =
    selectedObject.type === "text" || selectedObject.type === "i-text" || selectedObject.type === "textbox";
  const isShape =
    selectedObject.type === "rect" ||
    selectedObject.type === "circle" ||
    selectedObject.type === "triangle" ||
    selectedObject.type === "polygon";
  const isLine = selectedObject.type === "line";
  const isRect = selectedObject.type === "rect";

  return (
    <div className={"flex flex-col gap-4 p-3"}>
      {/* General Properties */}
      <div className={"flex flex-col gap-4"}>
        <Label className={"text-xs font-semibold text-muted-foreground"}>General</Label>

        {/* Position */}
        <div className={"grid grid-cols-2 gap-2"}>
          <div className={"flex flex-col gap-1"}>
            <Label className={"text-xs text-muted-foreground"}>X</Label>
            <Input
              aria-label="X Position"
              className={"h-8"}
              onBlur={handlePropertyBlur}
              onChange={(e) => handlePropertyChange("left", parseInt(e.target.value, 10) || 0)}
              type={"number"}
              value={properties.left}
            />
          </div>
          <div className={"flex flex-col gap-1"}>
            <Label className={"text-xs text-muted-foreground"}>Y</Label>
            <Input
              aria-label="Y Position"
              className={"h-8"}
              onBlur={handlePropertyBlur}
              onChange={(e) => handlePropertyChange("top", parseInt(e.target.value, 10) || 0)}
              type={"number"}
              value={properties.top}
            />
          </div>
        </div>

        {/* Size */}
        <div className={"grid grid-cols-2 gap-2"}>
          <div className={"flex flex-col gap-1"}>
            <Label className={"text-xs text-muted-foreground"}>Width</Label>
            <Input
              aria-label="Width"
              className={"h-8"}
              onBlur={handlePropertyBlur}
              onChange={(e) => handlePropertyChange("width", parseInt(e.target.value, 10) || 1)}
              type={"number"}
              value={properties.width}
            />
          </div>
          <div className={"flex flex-col gap-1"}>
            <Label className={"text-xs text-muted-foreground"}>Height</Label>
            <Input
              aria-label="Height"
              className={"h-8"}
              onBlur={handlePropertyBlur}
              onChange={(e) => handlePropertyChange("height", parseInt(e.target.value, 10) || 1)}
              type={"number"}
              value={properties.height}
            />
          </div>
        </div>

        {/* Rotation */}
        <div className={"flex flex-col gap-2"}>
          <div className={"flex items-center justify-between"}>
            <Label className={"text-xs text-muted-foreground"}>Rotation</Label>
            <span className={"text-xs text-muted-foreground"}>{properties.rotation}°</span>
          </div>
          <Slider
            aria-label="Rotation"
            max={180}
            min={-180}
            onValueChange={([value]) => handlePropertyChange("rotation", value)}
            onValueCommit={handlePropertyBlur}
            step={1}
            value={[properties.rotation]}
          />
        </div>

        {/* Flip */}
        <div className={"flex items-center gap-2"}>
          <Button
            className={"h-8 flex-1"}
            onClick={() => handleFlip("horizontal")}
            size={"sm"}
            type={"button"}
            variant={"outline"}
          >
            <FlipHorizontal data-icon="inline-start" />
            Flip H
          </Button>
          <Button
            className={"h-8 flex-1"}
            onClick={() => handleFlip("vertical")}
            size={"sm"}
            type={"button"}
            variant={"outline"}
          >
            <FlipVertical data-icon="inline-start" />
            Flip V
          </Button>
        </div>

        {/* Opacity */}
        <div className={"flex flex-col gap-2"}>
          <div className={"flex items-center justify-between"}>
            <Label className={"text-xs text-muted-foreground"}>Opacity</Label>
            <span className={"text-xs text-muted-foreground"}>{properties.opacity}%</span>
          </div>
          <Slider
            aria-label="Opacity"
            max={100}
            min={0}
            onValueChange={([value]) => handlePropertyChange("opacity", value)}
            onValueCommit={handlePropertyBlur}
            step={1}
            value={[properties.opacity]}
          />
        </div>

        {/* Blend Mode */}
        <div className={"flex flex-col gap-2"}>
          <Label className={"text-xs text-muted-foreground"}>Blend Mode</Label>
          <Select
            onValueChange={(value) => {
              handlePropertyChange("blendMode", value);
              saveHistory();
            }}
            value={properties.blendMode}
          >
            <SelectTrigger aria-label="Blend Mode" className={"h-8"}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BLEND_MODES.map((mode) => (
                <SelectItem key={mode.value} value={mode.value}>
                  {mode.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Text Properties */}
      {isText && (
        <>
          <Separator />
          <div className={"flex flex-col gap-4"}>
            <Label className={"text-xs font-semibold text-muted-foreground"}>Typography</Label>

            {/* Text Color */}
            <ColorPicker
              color={properties.fill || "#000000"}
              label={"Color"}
              onChange={(color) => handlePropertyChange("fill", color)}
              onCommit={saveHistory}
            />

            {/* Font Family */}
            <div className={"flex flex-col gap-2"}>
              <Label className={"text-xs text-muted-foreground"}>Font Family</Label>
              <Select
                onValueChange={(value) => {
                  handlePropertyChange("fontFamily", value);
                  saveHistory();
                }}
                value={properties.fontFamily}
              >
                <SelectTrigger aria-label="Font Family" className={"h-8"}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FONT_FAMILIES.map((font) => (
                    <SelectItem key={font} value={font}>
                      {font}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Font Size */}
            <div className={"flex flex-col gap-2"}>
              <div className={"flex items-center justify-between"}>
                <Label className={"text-xs text-muted-foreground"}>Font Size</Label>
                <span className={"text-xs text-muted-foreground"}>{properties.fontSize}px</span>
              </div>
              <Slider
                aria-label="Font Size"
                max={200}
                min={8}
                onValueChange={([value]) => handlePropertyChange("fontSize", value)}
                onValueCommit={handlePropertyBlur}
                step={1}
                value={[properties.fontSize || 48]}
              />
            </div>

            {/* Font Weight */}
            <div className={"flex flex-col gap-2"}>
              <Label className={"text-xs text-muted-foreground"}>Font Weight</Label>
              <Select
                onValueChange={(value) => {
                  handlePropertyChange("fontWeight", value);
                  saveHistory();
                }}
                value={String(properties.fontWeight)}
              >
                <SelectTrigger aria-label="Font Weight" className={"h-8"}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FONT_WEIGHTS.map((weight) => (
                    <SelectItem key={weight.value} value={weight.value}>
                      {weight.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Text Alignment */}
            <div className={"flex flex-col gap-2"}>
              <Label className={"text-xs text-muted-foreground"}>Alignment</Label>
              <ToggleGroup
                className={"justify-start"}
                onValueChange={(value) => {
                  if (value) {
                    handlePropertyChange("textAlign", value);
                    saveHistory();
                  }
                }}
                type={"single"}
                value={properties.textAlign}
              >
                <ToggleGroupItem aria-label={"Align left"} className={"h-8 w-10"} value={"left"}>
                  <AlignLeft className={"h-3.5 w-3.5"} />
                </ToggleGroupItem>
                <ToggleGroupItem aria-label={"Align center"} className={"h-8 w-10"} value={"center"}>
                  <AlignCenter className={"h-3.5 w-3.5"} />
                </ToggleGroupItem>
                <ToggleGroupItem aria-label={"Align right"} className={"h-8 w-10"} value={"right"}>
                  <AlignRight className={"h-3.5 w-3.5"} />
                </ToggleGroupItem>
                <ToggleGroupItem aria-label={"Align justify"} className={"h-8 w-10"} value={"justify"}>
                  <AlignJustify className={"h-3.5 w-3.5"} />
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            {/* Text Style */}
            <div className={"flex flex-col gap-2"}>
              <Label className={"text-xs text-muted-foreground"}>Style</Label>
              <div className={"flex items-center gap-2"}>
                <Button
                  aria-label="Italic"
                  className={"h-8 flex-1"}
                  onClick={() => {
                    handlePropertyChange("fontStyle", properties.fontStyle === "italic" ? "normal" : "italic");
                    saveHistory();
                  }}
                  size={"sm"}
                  type={"button"}
                  variant={properties.fontStyle === "italic" ? "default" : "outline"}
                >
                  <Italic className={"h-3.5 w-3.5"} />
                </Button>
                <Button
                  aria-label="Underline"
                  className={"h-8 flex-1"}
                  onClick={() => {
                    handlePropertyChange("underline", !properties.underline);
                    saveHistory();
                  }}
                  size={"sm"}
                  type={"button"}
                  variant={properties.underline ? "default" : "outline"}
                >
                  <Underline className={"h-3.5 w-3.5"} />
                </Button>
                <Button
                  aria-label="Strikethrough"
                  className={"h-8 flex-1"}
                  onClick={() => {
                    handlePropertyChange("linethrough", !properties.linethrough);
                    saveHistory();
                  }}
                  size={"sm"}
                  type={"button"}
                  variant={properties.linethrough ? "default" : "outline"}
                >
                  <Strikethrough className={"h-3.5 w-3.5"} />
                </Button>
              </div>
            </div>

            {/* Line Height */}
            <div className={"flex flex-col gap-2"}>
              <div className={"flex items-center justify-between"}>
                <Label className={"text-xs text-muted-foreground"}>Line Height</Label>
                <span className={"text-xs text-muted-foreground"}>{properties.lineHeight?.toFixed(2)}</span>
              </div>
              <Slider
                aria-label="Line Height"
                max={3}
                min={0.5}
                onValueChange={([value]) => handlePropertyChange("lineHeight", value)}
                onValueCommit={handlePropertyBlur}
                step={0.01}
                value={[properties.lineHeight || 1.16]}
              />
            </div>

            {/* Letter Spacing */}
            <div className={"flex flex-col gap-2"}>
              <div className={"flex items-center justify-between"}>
                <Label className={"text-xs text-muted-foreground"}>Letter Spacing</Label>
                <span className={"text-xs text-muted-foreground"}>{properties.charSpacing}</span>
              </div>
              <Slider
                aria-label="Letter Spacing"
                max={800}
                min={-200}
                onValueChange={([value]) => handlePropertyChange("charSpacing", value)}
                onValueCommit={handlePropertyBlur}
                step={10}
                value={[properties.charSpacing || 0]}
              />
            </div>
          </div>
        </>
      )}

      {/* Shape Properties */}
      {(isShape || isLine) && (
        <>
          <Separator />
          <div className={"flex flex-col gap-4"}>
            <Label className={"text-xs font-semibold text-muted-foreground"}>{isLine ? "Line" : "Shape"}</Label>

            {/* Fill Color (not for lines) */}
            {!isLine && (
              <ColorPicker
                color={properties.fill || "#3b82f6"}
                label={"Fill"}
                onChange={(color) => handlePropertyChange("fill", color)}
                onCommit={saveHistory}
              />
            )}

            {/* Stroke Color */}
            <ColorPicker
              color={properties.stroke || "#000000"}
              label={"Stroke"}
              onChange={(color) => handlePropertyChange("stroke", color)}
              onCommit={saveHistory}
            />

            {/* Stroke Width */}
            <div className={"flex flex-col gap-2"}>
              <div className={"flex items-center justify-between"}>
                <Label className={"text-xs text-muted-foreground"}>Stroke Width</Label>
                <span className={"text-xs text-muted-foreground"}>{properties.strokeWidth}px</span>
              </div>
              <Slider
                aria-label="Stroke Width"
                max={20}
                min={0}
                onValueChange={([value]) => handlePropertyChange("strokeWidth", value)}
                onValueCommit={handlePropertyBlur}
                step={1}
                value={[properties.strokeWidth ?? 2]}
              />
            </div>

            {/* Stroke Style */}
            <div className={"flex flex-col gap-2"}>
              <Label className={"text-xs text-muted-foreground"}>Stroke Style</Label>
              <Select
                onValueChange={handleStrokeDashChange}
                value={
                  !properties.strokeDashArray || properties.strokeDashArray.length === 0
                    ? "solid"
                    : properties.strokeDashArray[0] === 10
                      ? "dashed"
                      : "dotted"
                }
              >
                <SelectTrigger aria-label="Stroke Style" className={"h-8"}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={"solid"}>Solid</SelectItem>
                  <SelectItem value={"dashed"}>Dashed</SelectItem>
                  <SelectItem value={"dotted"}>Dotted</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Corner Radius (rectangles only) */}
            {isRect && (
              <div className={"flex flex-col gap-2"}>
                <div className={"flex items-center justify-between"}>
                  <Label className={"text-xs text-muted-foreground"}>Corner Radius</Label>
                  <span className={"text-xs text-muted-foreground"}>{properties.rx}px</span>
                </div>
                <Slider
                  aria-label="Corner Radius"
                  max={100}
                  min={0}
                  onValueChange={([value]) => {
                    handlePropertyChange("rx", value);
                    handlePropertyChange("ry", value);
                  }}
                  onValueCommit={handlePropertyBlur}
                  step={1}
                  value={[properties.rx || 0]}
                />
              </div>
            )}
          </div>
        </>
      )}

      {/* Shadow Effects */}
      <Separator />
      <div className={"flex flex-col gap-4"}>
        <Label className={"text-xs font-semibold text-muted-foreground"}>Shadow</Label>

        {/* Shadow Color */}
        <ColorPicker
          color={properties.shadowColor || "#000000"}
          label={"Color"}
          onChange={(color) => handlePropertyChange("shadowColor", color)}
          onCommit={saveHistory}
        />

        {/* Shadow Blur */}
        <div className={"flex flex-col gap-2"}>
          <div className={"flex items-center justify-between"}>
            <Label className={"text-xs text-muted-foreground"}>Blur</Label>
            <span className={"text-xs text-muted-foreground"}>{properties.shadowBlur}px</span>
          </div>
          <Slider
            aria-label="Blur"
            max={50}
            min={0}
            onValueChange={([value]) => handlePropertyChange("shadowBlur", value)}
            onValueCommit={handlePropertyBlur}
            step={1}
            value={[properties.shadowBlur || 0]}
          />
        </div>

        {/* Shadow Offset */}
        <div className={"grid grid-cols-2 gap-2"}>
          <div className={"flex flex-col gap-1"}>
            <Label className={"text-xs text-muted-foreground"}>Offset X</Label>
            <Input
              aria-label="Offset X"
              className={"h-8"}
              onBlur={handlePropertyBlur}
              onChange={(e) => handlePropertyChange("shadowOffsetX", parseInt(e.target.value, 10) || 0)}
              type={"number"}
              value={properties.shadowOffsetX || 0}
            />
          </div>
          <div className={"flex flex-col gap-1"}>
            <Label className={"text-xs text-muted-foreground"}>Offset Y</Label>
            <Input
              aria-label="Offset Y"
              className={"h-8"}
              onBlur={handlePropertyBlur}
              onChange={(e) => handlePropertyChange("shadowOffsetY", parseInt(e.target.value, 10) || 0)}
              type={"number"}
              value={properties.shadowOffsetY || 0}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Adjustments Section
// ============================================================================

const NO_ADJUSTMENTS = { brightness: 0, contrast: 0, saturation: 0, blur: 0, hue: 0, grayscale: false };

type ImageAdjustments = typeof NO_ADJUSTMENTS;

function toFilters(adjustments: ImageAdjustments) {
  const { brightness, contrast, saturation, blur, hue, grayscale } = adjustments;
  return [
    brightness !== 0 && new imageFilters.Brightness({ brightness: brightness / 100 }),
    contrast !== 0 && new imageFilters.Contrast({ contrast: contrast / 100 }),
    saturation !== 0 && new imageFilters.Saturation({ saturation: saturation / 100 }),
    blur !== 0 && new imageFilters.Blur({ blur }),
    // Fabric counts half turns
    hue !== 0 && new imageFilters.HueRotation({ rotation: hue / 180 }),
    grayscale && new imageFilters.Grayscale(),
  ].filter((filter) => filter !== false);
}

function toAdjustments(image: FabricImage): ImageAdjustments {
  const adjustments = { ...NO_ADJUSTMENTS };
  for (const filter of image.filters) {
    if (filter instanceof imageFilters.Brightness) adjustments.brightness = Math.round(filter.brightness * 100);
    else if (filter instanceof imageFilters.Contrast) adjustments.contrast = Math.round(filter.contrast * 100);
    else if (filter instanceof imageFilters.Saturation) adjustments.saturation = Math.round(filter.saturation * 100);
    else if (filter instanceof imageFilters.Blur) adjustments.blur = filter.blur;
    else if (filter instanceof imageFilters.HueRotation) adjustments.hue = Math.round(filter.rotation * 180);
    else if (filter instanceof imageFilters.Grayscale) adjustments.grayscale = true;
  }
  return adjustments;
}

function AdjustmentsSection() {
  const { canvas, selectedObjects, saveHistory } = useDesigner();
  const selectedObject = selectedObjects[0] as FabricObject | undefined;
  const [filters, setFilters] = useState(NO_ADJUSTMENTS);

  useEffect(() => {
    if (selectedObject instanceof FabricImage) setFilters(toAdjustments(selectedObject));
  }, [selectedObject]);

  function applyAdjustments(adjustments: ImageAdjustments) {
    if (!(selectedObject instanceof FabricImage)) return;

    setFilters(adjustments);
    selectedObject.filters = toFilters(adjustments);
    selectedObject.applyFilters();
    canvas?.renderAll();
  }

  function handleFilterChange(key: keyof ImageAdjustments, value: number | boolean) {
    applyAdjustments({ ...filters, [key]: value });
  }

  function handleFilterBlur() {
    saveHistory();
  }

  function handleFlipImage(direction: "horizontal" | "vertical") {
    if (!selectedObject) return;
    const key = direction === "horizontal" ? "flipX" : "flipY";
    const currentValue = selectedObject[key as keyof FabricObject] as boolean;
    selectedObject.set({ [key]: !currentValue });
    selectedObject.setCoords();
    canvas?.renderAll();
    saveHistory();
  }

  function handleResetFilters() {
    applyAdjustments(NO_ADJUSTMENTS);
    saveHistory();
  }

  if (!selectedObject) {
    return (
      <div className={"flex flex-col items-center justify-center py-8 text-center"}>
        <AlertTriangle className={"h-10 w-10 text-muted-foreground/50"} />
        <p className={"mt-2 text-sm text-muted-foreground"}>Nothing Selected</p>
        <p className={"text-xs text-muted-foreground"}>Select an image to adjust</p>
      </div>
    );
  }

  // Only show adjustments for images
  if (selectedObject.type !== "image") {
    return (
      <div className={"flex flex-col items-center justify-center py-8 text-center"}>
        <Image className={"h-10 w-10 text-muted-foreground/50"} />
        <p className={"mt-2 text-sm text-muted-foreground"}>Image adjustments only</p>
        <p className={"text-xs text-muted-foreground"}>Select an image to see adjustments</p>
      </div>
    );
  }

  return (
    <div className={"flex flex-col gap-4 p-3"}>
      {/* Flip Controls */}
      <div className={"flex items-center gap-2"}>
        <Button
          className={"h-8 flex-1"}
          onClick={() => handleFlipImage("horizontal")}
          size={"sm"}
          type={"button"}
          variant={"outline"}
        >
          <FlipHorizontal data-icon="inline-start" />
          Flip H
        </Button>
        <Button
          className={"h-8 flex-1"}
          onClick={() => handleFlipImage("vertical")}
          size={"sm"}
          type={"button"}
          variant={"outline"}
        >
          <FlipVertical data-icon="inline-start" />
          Flip V
        </Button>
      </div>

      <Separator />

      {/* Brightness */}
      <div className={"flex flex-col gap-2"}>
        <div className={"flex items-center justify-between"}>
          <Label className={"text-xs text-muted-foreground"}>Brightness</Label>
          <span className={"text-xs text-muted-foreground"}>
            {filters.brightness > 0 ? "+" : ""}
            {filters.brightness}
          </span>
        </div>
        <Slider
          aria-label="Brightness"
          max={100}
          min={-100}
          onValueChange={([value]) => handleFilterChange("brightness", value)}
          onValueCommit={handleFilterBlur}
          step={1}
          value={[filters.brightness]}
        />
      </div>

      {/* Contrast */}
      <div className={"flex flex-col gap-2"}>
        <div className={"flex items-center justify-between"}>
          <Label className={"text-xs text-muted-foreground"}>Contrast</Label>
          <span className={"text-xs text-muted-foreground"}>
            {filters.contrast > 0 ? "+" : ""}
            {filters.contrast}
          </span>
        </div>
        <Slider
          aria-label="Contrast"
          max={100}
          min={-100}
          onValueChange={([value]) => handleFilterChange("contrast", value)}
          onValueCommit={handleFilterBlur}
          step={1}
          value={[filters.contrast]}
        />
      </div>

      {/* Saturation */}
      <div className={"flex flex-col gap-2"}>
        <div className={"flex items-center justify-between"}>
          <Label className={"text-xs text-muted-foreground"}>Saturation</Label>
          <span className={"text-xs text-muted-foreground"}>
            {filters.saturation > 0 ? "+" : ""}
            {filters.saturation}
          </span>
        </div>
        <Slider
          aria-label="Saturation"
          max={100}
          min={-100}
          onValueChange={([value]) => handleFilterChange("saturation", value)}
          onValueCommit={handleFilterBlur}
          step={1}
          value={[filters.saturation]}
        />
      </div>

      {/* Blur */}
      <div className={"flex flex-col gap-2"}>
        <div className={"flex items-center justify-between"}>
          <Label className={"text-xs text-muted-foreground"}>Blur</Label>
          <span className={"text-xs text-muted-foreground"}>{filters.blur.toFixed(1)}</span>
        </div>
        <Slider
          aria-label="Blur"
          max={1}
          min={0}
          onValueChange={([value]) => handleFilterChange("blur", value)}
          onValueCommit={handleFilterBlur}
          step={0.01}
          value={[filters.blur]}
        />
      </div>

      {/* Hue Rotation */}
      <div className={"flex flex-col gap-2"}>
        <div className={"flex items-center justify-between"}>
          <Label className={"text-xs text-muted-foreground"}>Hue</Label>
          <span className={"text-xs text-muted-foreground"}>{filters.hue}°</span>
        </div>
        <Slider
          aria-label="Hue"
          max={360}
          min={0}
          onValueChange={([value]) => handleFilterChange("hue", value)}
          onValueCommit={handleFilterBlur}
          step={1}
          value={[filters.hue]}
        />
      </div>

      {/* Grayscale */}
      <div className={"flex items-center justify-between"}>
        <Label className={"text-xs text-muted-foreground"}>Grayscale</Label>
        <input
          checked={filters.grayscale}
          className={"h-4 w-4"}
          onChange={(e) => {
            handleFilterChange("grayscale", e.target.checked);
            handleFilterBlur();
          }}
          type={"checkbox"}
        />
      </div>

      <Separator />

      {/* Reset Filters */}
      <Button className={"h-8 w-full"} onClick={handleResetFilters} size={"sm"} type={"button"} variant={"outline"}>
        <RotateCcw data-icon="inline-start" />
        Reset All Filters
      </Button>
    </div>
  );
}
