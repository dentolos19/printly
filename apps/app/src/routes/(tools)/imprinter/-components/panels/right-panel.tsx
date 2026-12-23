import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Lock,
  MapPin,
  RotateCcw,
  Trash2,
  Unlock,
} from "lucide-react";
import { useCallback, useState } from "react";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "#/components/ui/collapsible";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Separator } from "#/components/ui/separator";
import { Slider } from "#/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { cn } from "#/lib/utils";
import { FallbackImage } from "#/routes/(tools)/-shared/components/fallback-image";
import { ToolPanel } from "#/routes/(tools)/-shared/components/tool-panel";

import type { PrintArea } from "../../-types";
import { toDegrees, toRadians } from "../../-utils/rotation";
import { useImprinter } from "../hooks/use-imprinter";

export function RightPanel() {
  const { setRightPanelOpen } = useImprinter();
  const [printAreaOpen, setPrintAreaOpen] = useState(true);
  const [designsOpen, setDesignsOpen] = useState(true);
  const [transformOpen, setTransformOpen] = useState(true);

  return (
    <ToolPanel defaultWidth={288} onClose={() => setRightPanelOpen(false)} side="right" title="Properties">
      <div className="flex flex-col gap-1 p-2">
        <PrintAreaSection onOpenChange={setPrintAreaOpen} open={printAreaOpen} />
        <Separator className="my-1" />
        <AppliedDesignsSection onOpenChange={setDesignsOpen} open={designsOpen} />
        <Separator className="my-1" />
        <TransformSection onOpenChange={setTransformOpen} open={transformOpen} />
      </div>
    </ToolPanel>
  );
}

// ============================================================================
// Print Area Section
// ============================================================================

type PrintAreaSectionProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function PrintAreaSection({ open, onOpenChange }: PrintAreaSectionProps) {
  const { activePrintArea, setActivePrintArea, availablePrintAreas, selectedProduct, placementMode, setPlacementMode } =
    useImprinter();

  return (
    <Collapsible onOpenChange={onOpenChange} open={open}>
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md p-2 hover:bg-accent">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4" />
          <span className="text-sm font-medium">Print Area</span>
        </div>
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-3 px-2 pt-3 pb-2">
        {!selectedProduct ? (
          <p className="text-xs text-muted-foreground">Choose a product first.</p>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <Label className="text-xs">Active Area</Label>
              <Select onValueChange={(v) => setActivePrintArea(v as PrintArea)} value={activePrintArea}>
                <SelectTrigger aria-label="Active Area">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availablePrintAreas.map((area) => (
                    <SelectItem key={area.id} value={area.id}>
                      {area.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label className="text-xs">Placement Mode</Label>
              <ToggleGroup
                aria-label="Placement Mode"
                className="w-full"
                onValueChange={(mode) => mode && setPlacementMode(mode as "free" | "zone")}
                type="single"
                value={placementMode}
                variant="outline"
              >
                <ToggleGroupItem className="flex-1" value="zone">
                  Zone
                </ToggleGroupItem>
                <ToggleGroupItem className="flex-1" value="free">
                  Free
                </ToggleGroupItem>
              </ToggleGroup>
              <p className="text-xs text-muted-foreground">
                {placementMode === "zone"
                  ? "Designs stay inside the active print area."
                  : "Click the product to place a design."}
              </p>
            </div>
          </>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

// ============================================================================
// Applied Designs Section (Layer System)
// ============================================================================

type AppliedDesignsSectionProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function AppliedDesignsSection({ open, onOpenChange }: AppliedDesignsSectionProps) {
  const {
    appliedDesigns,
    selectedDesignId,
    selectDesign,
    removeDesign,
    duplicateDesign,
    moveDesignUp,
    moveDesignDown,
    renameDesign,
    toggleDesignVisibility,
    toggleDesignLock,
    availablePrintAreas,
  } = useImprinter();
  const [editingDesignId, setEditingDesignId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

  const startRenaming = useCallback((designId: string, currentName: string) => {
    setEditingDesignId(designId);
    setEditingName(currentName);
  }, []);

  const commitRenaming = useCallback(
    (designId: string, currentName: string) => {
      const trimmedName = editingName.trim();
      if (trimmedName && trimmedName !== currentName) {
        renameDesign(designId, trimmedName);
      }
      setEditingDesignId(null);
      setEditingName("");
    },
    [editingName, renameDesign],
  );

  const cancelRenaming = useCallback(() => {
    setEditingDesignId(null);
    setEditingName("");
  }, []);

  const getPrintAreaName = (areaId: string) => {
    const area = availablePrintAreas.find((a) => a.id === areaId);
    return area?.name || areaId;
  };

  return (
    <Collapsible onOpenChange={onOpenChange} open={open}>
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md p-2 hover:bg-accent">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4" />
          <span className="text-sm font-medium">Layers</span>
          <span className="text-xs text-muted-foreground">({appliedDesigns.length})</span>
        </div>
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-1 px-2 pt-3 pb-2">
        {appliedDesigns.length === 0 ? (
          <div className="py-4 text-center">
            <p className="text-xs text-muted-foreground">Choose a design to place it here.</p>
          </div>
        ) : (
          [...appliedDesigns].reverse().map((design, _idx) => (
            <div
              className={cn(
                "rounded-md border p-1.5 text-sm transition-colors hover:bg-accent",
                selectedDesignId === design.id && "border-primary bg-accent",
                !design.visible && "opacity-50",
              )}
              key={design.id}
            >
              <div className="flex flex-col gap-1">
                <button
                  className="flex min-w-0 items-center gap-2 overflow-hidden rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  onClick={() => selectDesign(design.id)}
                >
                  {design.designData.coverId && (
                    <FallbackImage
                      alt=""
                      className="size-9 shrink-0 rounded border object-cover"
                      showBadge={false}
                      src={
                        design.designData.coverId.startsWith("blob:") || design.designData.coverId.startsWith("data:")
                          ? design.designData.coverId
                          : `/assets/${design.designData.coverId}/view`
                      }
                    />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col items-start">
                    {editingDesignId === design.id ? (
                      <Input
                        aria-label="Placement Mode"
                        autoFocus
                        className="h-6 text-xs"
                        onBlur={() => commitRenaming(design.id, design.name || design.designData.name)}
                        onChange={(e) => setEditingName(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === "Enter") {
                            commitRenaming(design.id, design.name || design.designData.name);
                          }
                          if (e.key === "Escape") {
                            cancelRenaming();
                          }
                        }}
                        value={editingName}
                      />
                    ) : (
                      <span
                        className="w-full truncate text-left text-xs font-medium"
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          startRenaming(design.id, design.name || design.designData.name);
                        }}
                        title="Double-click to rename"
                      >
                        {design.name || design.designData.name}
                      </span>
                    )}
                    <Badge className="h-4 px-1 text-xs" variant="secondary">
                      {getPrintAreaName(design.printArea)}
                    </Badge>
                  </div>
                </button>
                <div className="flex items-center justify-between">
                  <Button
                    onClick={() => toggleDesignVisibility(design.id)}
                    size="icon-sm"
                    aria-label={design.visible ? "Hide" : "Show"}
                    title={design.visible ? "Hide" : "Show"}
                    variant="ghost"
                  >
                    {design.visible ? <Eye /> : <EyeOff />}
                  </Button>
                  <Button
                    onClick={() => toggleDesignLock(design.id)}
                    size="icon-sm"
                    aria-label={design.locked ? "Unlock" : "Lock"}
                    title={design.locked ? "Unlock" : "Lock"}
                    variant="ghost"
                  >
                    {design.locked ? <Lock /> : <Unlock />}
                  </Button>
                  <Button
                    onClick={() => moveDesignUp(design.id)}
                    size="icon-sm"
                    aria-label="Move Up"
                    title="Move Up"
                    variant="ghost"
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    onClick={() => moveDesignDown(design.id)}
                    size="icon-sm"
                    aria-label="Move Down"
                    title="Move Down"
                    variant="ghost"
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    onClick={() => duplicateDesign(design.id)}
                    size="icon-sm"
                    aria-label="Duplicate"
                    title="Duplicate"
                    variant="ghost"
                  >
                    <Copy />
                  </Button>
                  <Button
                    onClick={() => removeDesign(design.id)}
                    size="icon-sm"
                    aria-label="Delete"
                    title="Delete"
                    variant="ghost"
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

// ============================================================================
// Transform Section
// ============================================================================

type TransformSectionProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function TransformSection({ open, onOpenChange }: TransformSectionProps) {
  const {
    selectedDesignId,
    appliedDesigns,
    updateDesignTransform,
    updateDesignOpacity,
    updateDesignPrintArea,
    availablePrintAreas,
  } = useImprinter();

  const selectedDesign = appliedDesigns.find((d) => d.id === selectedDesignId);

  if (!selectedDesign) {
    return (
      <Collapsible onOpenChange={onOpenChange} open={open}>
        <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md p-2 hover:bg-accent">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4" />
            <span className="text-sm font-medium">Transform</span>
          </div>
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </CollapsibleTrigger>
        <CollapsibleContent className="px-2 pt-3 pb-2">
          <p className="text-xs text-muted-foreground">Select a layer to move or resize it.</p>
        </CollapsibleContent>
      </Collapsible>
    );
  }

  const isLocked = selectedDesign.locked;

  return (
    <Collapsible onOpenChange={onOpenChange} open={open}>
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md p-2 hover:bg-accent">
        <div className="flex items-center gap-2">
          <RotateCcw className="h-4 w-4" />
          <span className="text-sm font-medium">Transform</span>
          {isLocked && <Lock className="h-3 w-3 text-muted-foreground" />}
        </div>
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-4 px-2 pt-3 pb-2">
        <div className="flex flex-col gap-2">
          <Label className="text-xs">Print Area</Label>
          <Select
            disabled={isLocked}
            onValueChange={(v) => updateDesignPrintArea(selectedDesign.id, v as PrintArea)}
            value={selectedDesign.printArea}
          >
            <SelectTrigger aria-label="Print Area" className="h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {availablePrintAreas.map((area) => (
                <SelectItem key={area.id} value={area.id}>
                  {area.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs">Position X</Label>
            <span className="text-xs text-muted-foreground">{selectedDesign.transform.position[0].toFixed(2)}</span>
          </div>
          <Slider
            aria-label="Position X"
            disabled={isLocked}
            max={1}
            min={-1}
            onValueChange={([x]) =>
              updateDesignTransform(selectedDesign.id, {
                position: [x, selectedDesign.transform.position[1], selectedDesign.transform.position[2]],
              })
            }
            step={0.01}
            value={[selectedDesign.transform.position[0]]}
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs">Position Y</Label>
            <span className="text-xs text-muted-foreground">{selectedDesign.transform.position[1].toFixed(2)}</span>
          </div>
          <Slider
            aria-label="Position Y"
            disabled={isLocked}
            max={1}
            min={-1}
            onValueChange={([y]) =>
              updateDesignTransform(selectedDesign.id, {
                position: [selectedDesign.transform.position[0], y, selectedDesign.transform.position[2]],
              })
            }
            step={0.01}
            value={[selectedDesign.transform.position[1]]}
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs">Scale</Label>
            <span className="text-xs text-muted-foreground">{selectedDesign.transform.scale[0].toFixed(1)}x</span>
          </div>
          <Slider
            aria-label="Scale"
            disabled={isLocked}
            max={3}
            min={0.1}
            onValueChange={([s]) =>
              updateDesignTransform(selectedDesign.id, {
                scale: [s, s, s],
              })
            }
            step={0.1}
            value={[selectedDesign.transform.scale[0]]}
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs">Rotation</Label>
            <span className="text-xs text-muted-foreground">{toDegrees(selectedDesign.transform.rotation[2])}°</span>
          </div>
          <Slider
            aria-label="Rotation"
            disabled={isLocked}
            max={360}
            min={0}
            onValueChange={([r]) =>
              updateDesignTransform(selectedDesign.id, {
                rotation: [0, 0, toRadians(r)],
              })
            }
            step={1}
            value={[toDegrees(selectedDesign.transform.rotation[2])]}
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs">Opacity</Label>
            <span className="text-xs text-muted-foreground">{Math.round(selectedDesign.opacity * 100)}%</span>
          </div>
          <Slider
            aria-label="Opacity"
            disabled={isLocked}
            max={100}
            min={0}
            onValueChange={([o]) => {
              updateDesignOpacity(selectedDesign.id, o / 100);
            }}
            step={1}
            value={[selectedDesign.opacity * 100]}
          />
        </div>

        <Button
          className="w-full"
          disabled={isLocked}
          onClick={() =>
            updateDesignTransform(selectedDesign.id, {
              position: [0, 0, 0],
              rotation: [0, 0, 0],
              scale: [1, 1, 1],
            })
          }
          size="sm"
          variant="outline"
        >
          <RotateCcw data-icon="inline-start" />
          Reset Transform
        </Button>
      </CollapsibleContent>
    </Collapsible>
  );
}
