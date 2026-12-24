import { FabricImage, type FabricObject, FabricText, filters as imageFilters, Rect } from "fabric";
import {
  AlertTriangle,
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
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
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { cn } from "#/lib/utils";
import { LabeledSlider } from "#/routes/(tools)/-components/labeled-slider";
import { ToolPanel } from "#/routes/(tools)/-components/tool-panel";

import { BLEND_MODES, type LayerItem } from "../../-types";
import { ColorPicker } from "../color-picker";
import { useDesigner } from "../hooks/use-designer";

export function RightPanel({ onClose }: { onClose: () => void }) {
  return (
    <ToolPanel defaultWidth={288} onClose={onClose} side="right" title="Layers and Properties">
      <PanelSection icon={Layers} title="Layers">
        <LayersSection />
      </PanelSection>
      <Separator />
      <PanelSection icon={Settings} title="Properties">
        <PropertiesSection />
      </PanelSection>
      <Separator />
      <PanelSection defaultOpen={false} icon={Sliders} title="Adjustments">
        <AdjustmentsSection />
      </PanelSection>
    </ToolPanel>
  );
}

function PanelSection({
  children,
  defaultOpen = true,
  icon: Icon,
  title,
}: {
  children: ReactNode;
  defaultOpen?: boolean;
  icon: LucideIcon;
  title: string;
}) {
  return (
    <Collapsible className="group/section" defaultOpen={defaultOpen}>
      <CollapsibleTrigger className="flex w-full items-center gap-2 px-3 py-2 outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset pointer-coarse:py-3">
        <Icon className="size-4" />
        <span className="flex-1 text-left text-sm font-medium">{title}</span>
        <ChevronRight className="size-4 group-data-[state=open]/section:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}

function EmptySection({ description, icon: Icon, title }: { description: string; icon: LucideIcon; title: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <Icon className="h-10 w-10 text-muted-foreground/50" />
      <p className="mt-2 text-sm text-muted-foreground">{title}</p>
      <p className="text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

const LAYER_ICONS: Record<string, LucideIcon> = {
  circle: Circle,
  group: Layers,
  "i-text": Type,
  image: Image,
  line: Minus,
  text: Type,
  textbox: Type,
  triangle: Triangle,
};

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
    const name = editingName.trim();
    if (name && name !== layer.name) renameLayer(layer.id, name);
    setEditingLayerId(null);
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

  const selectedLayer = layers.find((layer) => selectedObjects.includes(layer.object));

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

    // The list shows the top layer first, and the canvas keeps it last
    const objects = canvas.getObjects();
    const object = objects[objects.length - 1 - draggedIndex];
    canvas.remove(object);
    canvas.insertAt(objects.length - 1 - dropIndex, object);
    canvas.renderAll();

    saveHistory();
    handleDragEnd();
  }

  if (layers.length === 0) {
    return <EmptySection description="Add a shape, text, or an image." icon={Layers} title="No Layers Yet" />;
  }

  return (
    <div className={"flex flex-col"}>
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

      <div className={"flex flex-col"}>
        {layers.map((layer, index) => {
          const Icon = LAYER_ICONS[layer.type] ?? Square;
          const selected = selectedObjects.includes(layer.object);

          return (
            <div
              className={cn(
                "group flex cursor-pointer items-center gap-2 px-3 py-1.5",
                "transition-colors hover:bg-accent",
                selected && "bg-accent",
                dragOverIndex === index && "border-t-2 border-ring",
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
                    if (e.key === "Enter") commitRenaming(layer);
                    if (e.key === "Escape") setEditingLayerId(null);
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

const TEXT_TYPES = ["i-text", "text", "textbox"];
const SHAPE_TYPES = ["circle", "polygon", "rect", "triangle"];

const STROKE_STYLES = [
  { value: "solid", label: "Solid", dashes: [] },
  { value: "dashed", label: "Dashed", dashes: [10, 5] },
  { value: "dotted", label: "Dotted", dashes: [2, 2] },
];

const ALIGNMENTS = [
  { value: "left", icon: AlignLeft },
  { value: "center", icon: AlignCenter },
  { value: "right", icon: AlignRight },
  { value: "justify", icon: AlignJustify },
];

/** Reads an object's properties the way the panel shows them. */
function readProperties(object: FabricObject) {
  const text = object instanceof FabricText ? object : null;
  const isLine = object.type === "line";
  const { blur = 0, color = "#000000", offsetX = 0, offsetY = 0 } = object.shadow ?? {};

  return {
    left: Math.round(object.left),
    top: Math.round(object.top),
    width: Math.round(object.width * object.scaleX),
    height: Math.round(object.height * object.scaleY),
    opacity: Math.round(object.opacity * 100),
    rotation: Math.round(object.angle),
    blendMode: object.globalCompositeOperation === "source-over" ? "normal" : object.globalCompositeOperation,
    fill: (object.fill as string) || (TEXT_TYPES.includes(object.type) ? "#000000" : "#3b82f6"),
    stroke: (object.stroke as string) || (isLine ? "#000000" : "#1d4ed8"),
    strokeWidth: object.strokeWidth,
    strokeDashArray: object.strokeDashArray ?? [],
    rx: object instanceof Rect ? object.rx : 0,
    // New text starts as "Inter, sans-serif" with the weight "normal", which are not in the lists
    fontFamily: text?.fontFamily.split(",")[0],
    fontSize: text?.fontSize ?? 48,
    fontWeight: text?.fontWeight === "normal" ? "400" : String(text?.fontWeight),
    fontStyle: text?.fontStyle,
    textAlign: text?.textAlign,
    lineHeight: text?.lineHeight ?? 1.16,
    charSpacing: text?.charSpacing ?? 0,
    underline: text?.underline ?? false,
    linethrough: text?.linethrough ?? false,
    shadowBlur: blur,
    shadowColor: color,
    shadowOffsetX: offsetX,
    shadowOffsetY: offsetY,
  };
}

type ObjectProperties = ReturnType<typeof readProperties>;

function writeProperties(object: FabricObject, properties: ObjectProperties, changes: Partial<ObjectProperties>) {
  const { blendMode, height, opacity, rotation, rx, width } = changes;
  const { shadowBlur, shadowColor, shadowOffsetX, shadowOffsetY, ...rest } = changes;

  if (width !== undefined) object.set({ scaleX: width / (object.width || 1) });
  else if (height !== undefined) object.set({ scaleY: height / (object.height || 1) });
  else if (opacity !== undefined) object.set({ opacity: opacity / 100 });
  else if (rotation !== undefined) object.set({ angle: rotation });
  else if (rx !== undefined) object.set({ rx, ry: rx });
  else if (blendMode !== undefined) {
    object.set({ globalCompositeOperation: blendMode === "normal" ? "source-over" : blendMode });
  } else if (Object.keys(rest).length > 0) object.set(rest);
  else {
    object.set({
      shadow: {
        blur: shadowBlur ?? properties.shadowBlur,
        color: shadowColor ?? properties.shadowColor,
        offsetX: shadowOffsetX ?? properties.shadowOffsetX,
        offsetY: shadowOffsetY ?? properties.shadowOffsetY,
      },
    });
  }
}

function FlipButtons({ object }: { object: FabricObject }) {
  const { canvas, saveHistory } = useDesigner();

  function flip(key: "flipX" | "flipY") {
    object.set({ [key]: !object[key] });
    object.setCoords();
    canvas?.renderAll();
    saveHistory();
  }

  return (
    <div className="flex items-center gap-2">
      <Button className="h-8 flex-1" onClick={() => flip("flipX")} size="sm" type="button" variant="outline">
        <FlipHorizontal data-icon="inline-start" />
        Flip H
      </Button>
      <Button className="h-8 flex-1" onClick={() => flip("flipY")} size="sm" type="button" variant="outline">
        <FlipVertical data-icon="inline-start" />
        Flip V
      </Button>
    </div>
  );
}

function PropertyGroup({ children, title }: { children: ReactNode; title: string }) {
  return (
    <div className="flex flex-col gap-4">
      <Label className="text-xs font-semibold text-muted-foreground">{title}</Label>
      {children}
    </div>
  );
}

function PropertySelect({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  value?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Select onValueChange={onChange} value={value}>
        <SelectTrigger aria-label={label} className="h-8">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function PropertyNumber({
  fallback = 0,
  label,
  name = label,
  onChange,
  onCommit,
  value,
}: {
  /** Stands in while the field is empty. */
  fallback?: number;
  label: string;
  name?: string;
  onChange: (value: number) => void;
  onCommit: () => void;
  value: number;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input
        aria-label={name}
        className="h-8"
        onBlur={onCommit}
        onChange={(event) => onChange(parseInt(event.target.value, 10) || fallback)}
        type="number"
        value={value}
      />
    </div>
  );
}

function PropertiesSection() {
  const { canvas, selectedObjects, saveHistory } = useDesigner();
  const [properties, setProperties] = useState<ObjectProperties | null>(null);
  const object = selectedObjects.at(0);

  useEffect(() => setProperties(object ? readProperties(object) : null), [object]);

  if (!object || !properties) {
    return (
      <EmptySection description="Select something on the canvas to change it." icon={Square} title="Nothing Selected" />
    );
  }

  /** Shows a change. It is recorded once someone finishes it, so dragging a slider is one step to undo. */
  function preview(changes: Partial<ObjectProperties>) {
    if (!object || !properties) return;
    writeProperties(object, properties, changes);
    object.setCoords();
    canvas?.renderAll();
    setProperties({ ...properties, ...changes });
  }

  function apply(changes: Partial<ObjectProperties>) {
    preview(changes);
    saveHistory();
  }

  const isText = TEXT_TYPES.includes(object.type);
  const isLine = object.type === "line";
  const isShape = SHAPE_TYPES.includes(object.type);
  const [firstDash] = properties.strokeDashArray;

  return (
    <div className="flex flex-col gap-4 p-3">
      <PropertyGroup title="General">
        <div className="grid grid-cols-2 gap-2">
          <PropertyNumber
            label="X"
            name="X Position"
            onChange={(left) => preview({ left })}
            onCommit={saveHistory}
            value={properties.left}
          />
          <PropertyNumber
            label="Y"
            name="Y Position"
            onChange={(top) => preview({ top })}
            onCommit={saveHistory}
            value={properties.top}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <PropertyNumber
            fallback={1}
            label="Width"
            onChange={(width) => preview({ width })}
            onCommit={saveHistory}
            value={properties.width}
          />
          <PropertyNumber
            fallback={1}
            label="Height"
            onChange={(height) => preview({ height })}
            onCommit={saveHistory}
            value={properties.height}
          />
        </div>
        <LabeledSlider
          display={`${properties.rotation}°`}
          label="Rotation"
          max={180}
          min={-180}
          onChange={(rotation) => preview({ rotation })}
          onCommit={saveHistory}
          value={properties.rotation}
        />
        <FlipButtons object={object} />
        <LabeledSlider
          display={`${properties.opacity}%`}
          label="Opacity"
          onChange={(opacity) => preview({ opacity })}
          onCommit={saveHistory}
          value={properties.opacity}
        />
        <PropertySelect
          label="Blend Mode"
          onChange={(blendMode) => apply({ blendMode: blendMode as GlobalCompositeOperation })}
          options={BLEND_MODES}
          value={properties.blendMode}
        />
      </PropertyGroup>

      {isText && (
        <>
          <Separator />
          <PropertyGroup title="Typography">
            <ColorPicker
              color={properties.fill}
              label="Color"
              onChange={(fill) => preview({ fill })}
              onCommit={saveHistory}
            />
            <PropertySelect
              label="Font Family"
              onChange={(fontFamily) => apply({ fontFamily })}
              options={FONT_FAMILIES.map((font) => ({ value: font, label: font }))}
              value={properties.fontFamily}
            />
            <LabeledSlider
              display={`${properties.fontSize}px`}
              label="Font Size"
              max={200}
              min={8}
              onChange={(fontSize) => preview({ fontSize })}
              onCommit={saveHistory}
              value={properties.fontSize}
            />
            <PropertySelect
              label="Font Weight"
              onChange={(fontWeight) => apply({ fontWeight })}
              options={FONT_WEIGHTS}
              value={properties.fontWeight}
            />
            <div className="flex flex-col gap-2">
              <Label className="text-xs text-muted-foreground">Alignment</Label>
              <ToggleGroup
                className="justify-start"
                onValueChange={(textAlign) => textAlign && apply({ textAlign: textAlign as FabricText["textAlign"] })}
                type="single"
                value={properties.textAlign}
              >
                {ALIGNMENTS.map(({ icon: Icon, value }) => (
                  <ToggleGroupItem aria-label={`Align ${value}`} className="h-8 w-10" key={value} value={value}>
                    <Icon className="h-3.5 w-3.5" />
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <div className="flex flex-col gap-2">
              <Label className="text-xs text-muted-foreground">Style</Label>
              <div className="flex items-center gap-2">
                <StyleButton
                  icon={Italic}
                  isActive={properties.fontStyle === "italic"}
                  label="Italic"
                  onClick={() => apply({ fontStyle: properties.fontStyle === "italic" ? "normal" : "italic" })}
                />
                <StyleButton
                  icon={Underline}
                  isActive={properties.underline}
                  label="Underline"
                  onClick={() => apply({ underline: !properties.underline })}
                />
                <StyleButton
                  icon={Strikethrough}
                  isActive={properties.linethrough}
                  label="Strikethrough"
                  onClick={() => apply({ linethrough: !properties.linethrough })}
                />
              </div>
            </div>
            <LabeledSlider
              display={properties.lineHeight.toFixed(2)}
              label="Line Height"
              max={3}
              min={0.5}
              onChange={(lineHeight) => preview({ lineHeight })}
              onCommit={saveHistory}
              step={0.01}
              value={properties.lineHeight}
            />
            <LabeledSlider
              display={String(properties.charSpacing)}
              label="Letter Spacing"
              max={800}
              min={-200}
              onChange={(charSpacing) => preview({ charSpacing })}
              onCommit={saveHistory}
              step={10}
              value={properties.charSpacing}
            />
          </PropertyGroup>
        </>
      )}

      {(isShape || isLine) && (
        <>
          <Separator />
          <PropertyGroup title={isLine ? "Line" : "Shape"}>
            {!isLine && (
              <ColorPicker
                color={properties.fill}
                label="Fill"
                onChange={(fill) => preview({ fill })}
                onCommit={saveHistory}
              />
            )}
            <ColorPicker
              color={properties.stroke}
              label="Stroke"
              onChange={(stroke) => preview({ stroke })}
              onCommit={saveHistory}
            />
            <LabeledSlider
              display={`${properties.strokeWidth}px`}
              label="Stroke Width"
              max={20}
              onChange={(strokeWidth) => preview({ strokeWidth })}
              onCommit={saveHistory}
              value={properties.strokeWidth}
            />
            <PropertySelect
              label="Stroke Style"
              onChange={(style) =>
                apply({ strokeDashArray: STROKE_STYLES.find(({ value }) => value === style)?.dashes ?? [] })
              }
              options={STROKE_STYLES}
              value={firstDash === undefined ? "solid" : firstDash === 10 ? "dashed" : "dotted"}
            />
            {object.type === "rect" && (
              <LabeledSlider
                display={`${properties.rx}px`}
                label="Corner Radius"
                onChange={(rx) => preview({ rx })}
                onCommit={saveHistory}
                value={properties.rx}
              />
            )}
          </PropertyGroup>
        </>
      )}

      <Separator />
      <PropertyGroup title="Shadow">
        <ColorPicker
          color={properties.shadowColor}
          label="Color"
          onChange={(shadowColor) => preview({ shadowColor })}
          onCommit={saveHistory}
        />
        <LabeledSlider
          display={`${properties.shadowBlur}px`}
          label="Blur"
          max={50}
          onChange={(shadowBlur) => preview({ shadowBlur })}
          onCommit={saveHistory}
          value={properties.shadowBlur}
        />
        <div className="grid grid-cols-2 gap-2">
          <PropertyNumber
            label="Offset X"
            onChange={(shadowOffsetX) => preview({ shadowOffsetX })}
            onCommit={saveHistory}
            value={properties.shadowOffsetX}
          />
          <PropertyNumber
            label="Offset Y"
            onChange={(shadowOffsetY) => preview({ shadowOffsetY })}
            onCommit={saveHistory}
            value={properties.shadowOffsetY}
          />
        </div>
      </PropertyGroup>
    </div>
  );
}

function StyleButton({
  icon: Icon,
  isActive,
  label,
  onClick,
}: {
  icon: LucideIcon;
  isActive: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      aria-label={label}
      aria-pressed={isActive}
      className="h-8 flex-1"
      onClick={onClick}
      size="sm"
      type="button"
      variant={isActive ? "default" : "outline"}
    >
      <Icon className="h-3.5 w-3.5" />
    </Button>
  );
}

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
  const object = selectedObjects.at(0);
  const [adjustments, setAdjustments] = useState(NO_ADJUSTMENTS);

  useEffect(() => {
    if (object instanceof FabricImage) setAdjustments(toAdjustments(object));
  }, [object]);

  if (!object) {
    return <EmptySection description="Select an image to adjust" icon={AlertTriangle} title="Nothing Selected" />;
  }

  if (!(object instanceof FabricImage)) {
    return (
      <EmptySection description="Select an image to see adjustments" icon={Image} title="Image adjustments only" />
    );
  }

  function preview(changes: Partial<ImageAdjustments>) {
    if (!(object instanceof FabricImage)) return;
    const next = { ...adjustments, ...changes };
    setAdjustments(next);
    object.filters = toFilters(next);
    object.applyFilters();
    canvas?.renderAll();
  }

  const toSigned = (value: number) => (value > 0 ? `+${value}` : String(value));

  return (
    <div className="flex flex-col gap-4 p-3">
      <FlipButtons object={object} />
      <Separator />
      <LabeledSlider
        display={toSigned(adjustments.brightness)}
        label="Brightness"
        min={-100}
        onChange={(brightness) => preview({ brightness })}
        onCommit={saveHistory}
        value={adjustments.brightness}
      />
      <LabeledSlider
        display={toSigned(adjustments.contrast)}
        label="Contrast"
        min={-100}
        onChange={(contrast) => preview({ contrast })}
        onCommit={saveHistory}
        value={adjustments.contrast}
      />
      <LabeledSlider
        display={toSigned(adjustments.saturation)}
        label="Saturation"
        min={-100}
        onChange={(saturation) => preview({ saturation })}
        onCommit={saveHistory}
        value={adjustments.saturation}
      />
      <LabeledSlider
        display={adjustments.blur.toFixed(1)}
        label="Blur"
        max={1}
        onChange={(blur) => preview({ blur })}
        onCommit={saveHistory}
        step={0.01}
        value={adjustments.blur}
      />
      <LabeledSlider
        display={`${adjustments.hue}°`}
        label="Hue"
        max={360}
        onChange={(hue) => preview({ hue })}
        onCommit={saveHistory}
        value={adjustments.hue}
      />
      <Label className="flex items-center justify-between text-xs text-muted-foreground">
        Grayscale
        <input
          checked={adjustments.grayscale}
          className="h-4 w-4"
          onChange={(event) => {
            preview({ grayscale: event.target.checked });
            saveHistory();
          }}
          type="checkbox"
        />
      </Label>
      <Separator />
      <Button
        className="h-8 w-full"
        onClick={() => {
          preview(NO_ADJUSTMENTS);
          saveHistory();
        }}
        size="sm"
        type="button"
        variant="outline"
      >
        <RotateCcw data-icon="inline-start" />
        Reset All Filters
      </Button>
    </div>
  );
}
