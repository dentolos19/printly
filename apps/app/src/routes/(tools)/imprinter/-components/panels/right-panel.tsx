import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Lock,
  type LucideIcon,
  MapPin,
  RotateCcw,
  Trash2,
  Unlock,
} from "lucide-react";
import { type ReactNode, useState } from "react";

import { FallbackImage } from "#/components/fallback-image";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "#/components/ui/collapsible";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Separator } from "#/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { cn } from "#/lib/utils";
import { LabeledSlider } from "#/routes/(tools)/-components/labeled-slider";
import { ToolPanel } from "#/routes/(tools)/-components/tool-panel";

import { getCoverUrl } from "../../-utils/print";
import { toDegrees, toRadians } from "../../-utils/rotation";
import { useImprinter } from "../hooks/use-imprinter";

export function RightPanel() {
  const { setRightPanelOpen } = useImprinter();

  return (
    <ToolPanel defaultWidth={288} onClose={() => setRightPanelOpen(false)} side="right" title="Properties">
      <div className="flex flex-col gap-1 p-2">
        <PrintAreaSection />
        <Separator className="my-1" />
        <LayersSection />
        <Separator className="my-1" />
        <TransformSection />
      </div>
    </ToolPanel>
  );
}

function PanelSection({
  children,
  icon: Icon,
  title,
  titleExtra,
}: {
  children: ReactNode;
  icon: LucideIcon;
  title: string;
  titleExtra?: ReactNode;
}) {
  return (
    <Collapsible className="group/section" defaultOpen>
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md p-2 hover:bg-accent">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4" />
          <span className="text-sm font-medium">{title}</span>
          {titleExtra}
        </div>
        <ChevronRight className="size-4 group-data-[state=open]/section:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-2 pt-3 pb-2">{children}</CollapsibleContent>
    </Collapsible>
  );
}

function PrintAreaSelect({
  disabled,
  label,
  onChange,
  value,
}: {
  disabled?: boolean;
  label: string;
  onChange: (id: string) => void;
  value: string;
}) {
  const { availablePrintAreas } = useImprinter();

  return (
    <div className="flex flex-col gap-2">
      <Label className="text-xs">{label}</Label>
      <Select disabled={disabled} onValueChange={onChange} value={value}>
        <SelectTrigger aria-label={label}>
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
  );
}

function PrintAreaSection() {
  const { activePrintArea, placementMode, selectedProduct, setActivePrintArea, setPlacementMode } = useImprinter();

  return (
    <PanelSection icon={MapPin} title="Print Area">
      {selectedProduct ? (
        <div className="flex flex-col gap-3">
          <PrintAreaSelect label="Active Area" onChange={setActivePrintArea} value={activePrintArea} />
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
                : "Click the product to move the selected layer there."}
            </p>
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Choose a product first.</p>
      )}
    </PanelSection>
  );
}

function LayersSection() {
  const {
    appliedDesigns,
    selectedDesignId,
    selectDesign,
    removeDesign,
    duplicateDesign,
    moveDesign,
    renameDesign,
    toggleDesignVisibility,
    toggleDesignLock,
    availablePrintAreas,
  } = useImprinter();
  const [editingDesignId, setEditingDesignId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

  function commitRenaming(designId: string, currentName: string) {
    const name = editingName.trim();
    if (name && name !== currentName) renameDesign(designId, name);
    setEditingDesignId(null);
  }

  const getPrintAreaName = (areaId: string) => availablePrintAreas.find(({ id }) => id === areaId)?.name ?? areaId;

  return (
    <PanelSection
      icon={Layers}
      title="Layers"
      titleExtra={<span className="text-xs text-muted-foreground">({appliedDesigns.length})</span>}
    >
      <div className="flex flex-col gap-1">
        {appliedDesigns.length === 0 ? (
          <div className="py-4 text-center">
            <p className="text-xs text-muted-foreground">Choose a design to place it here.</p>
          </div>
        ) : (
          [...appliedDesigns].reverse().map((design) => {
            const coverUrl = getCoverUrl(design);

            return (
              <div
                className={cn(
                  "rounded-md border p-1.5 text-sm transition-colors hover:bg-accent",
                  selectedDesignId === design.id && "border-ring bg-accent",
                  !design.visible && "opacity-50",
                )}
                key={design.id}
              >
                <div className="flex flex-col gap-1">
                  <button
                    className="flex min-w-0 items-center gap-2 overflow-hidden rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    onClick={() => selectDesign(design.id)}
                  >
                    {coverUrl && (
                      <FallbackImage
                        alt=""
                        className="size-9 shrink-0 rounded border object-cover"
                        showBadge={false}
                        src={coverUrl}
                      />
                    )}
                    <div className="flex min-w-0 flex-1 flex-col items-start">
                      {editingDesignId === design.id ? (
                        <Input
                          aria-label="Layer Name"
                          autoFocus
                          className="h-6 text-xs"
                          onBlur={() => commitRenaming(design.id, design.name)}
                          onChange={(e) => setEditingName(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === "Enter") commitRenaming(design.id, design.name);
                            if (e.key === "Escape") setEditingDesignId(null);
                          }}
                          value={editingName}
                        />
                      ) : (
                        <span
                          className="w-full truncate text-left text-xs font-medium"
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            setEditingDesignId(design.id);
                            setEditingName(design.name);
                          }}
                          title="Double-click to rename"
                        >
                          {design.name}
                        </span>
                      )}
                      <Badge className="h-4 px-1 text-xs" variant="secondary">
                        {getPrintAreaName(design.printArea)}
                      </Badge>
                    </div>
                  </button>
                  <div className="flex items-center justify-between">
                    <LayerAction
                      icon={design.visible ? Eye : EyeOff}
                      label={design.visible ? "Hide" : "Show"}
                      onClick={() => toggleDesignVisibility(design.id)}
                    />
                    <LayerAction
                      icon={design.locked ? Lock : Unlock}
                      label={design.locked ? "Unlock" : "Lock"}
                      onClick={() => toggleDesignLock(design.id)}
                    />
                    <LayerAction icon={ArrowUp} label="Move Up" onClick={() => moveDesign(design.id, 1)} />
                    <LayerAction icon={ArrowDown} label="Move Down" onClick={() => moveDesign(design.id, -1)} />
                    <LayerAction icon={Copy} label="Duplicate" onClick={() => duplicateDesign(design.id)} />
                    <LayerAction icon={Trash2} label="Delete" onClick={() => removeDesign(design.id)} />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </PanelSection>
  );
}

function LayerAction({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <Button aria-label={label} onClick={onClick} size="icon-sm" title={label} variant="ghost">
      <Icon />
    </Button>
  );
}

function TransformSection() {
  const { appliedDesigns, selectedDesignId, updateDesignOpacity, updateDesignPrintArea, updateDesignTransform } =
    useImprinter();
  const design = appliedDesigns.find(({ id }) => id === selectedDesignId);

  if (!design) {
    return (
      <PanelSection icon={RotateCcw} title="Transform">
        <p className="text-xs text-muted-foreground">Select a layer to move or resize it.</p>
      </PanelSection>
    );
  }

  const { id, locked, opacity, printArea } = design;
  const [x, y, z] = design.transform.position;
  const [scale] = design.transform.scale;
  const degrees = toDegrees(design.transform.rotation[2]);

  return (
    <PanelSection
      icon={RotateCcw}
      title="Transform"
      titleExtra={locked && <Lock className="h-3 w-3 text-muted-foreground" />}
    >
      <div className="flex flex-col gap-4">
        <PrintAreaSelect
          disabled={locked}
          label="Print Area"
          onChange={(area) => updateDesignPrintArea(id, area)}
          value={printArea}
        />
        <LabeledSlider
          disabled={locked}
          display={x.toFixed(2)}
          label="Position X"
          max={1}
          min={-1}
          onChange={(next) => updateDesignTransform(id, { position: [next, y, z] })}
          step={0.01}
          value={x}
        />
        <LabeledSlider
          disabled={locked}
          display={y.toFixed(2)}
          label="Position Y"
          max={1}
          min={-1}
          onChange={(next) => updateDesignTransform(id, { position: [x, next, z] })}
          step={0.01}
          value={y}
        />
        <LabeledSlider
          disabled={locked}
          display={`${scale.toFixed(1)}x`}
          label="Scale"
          max={3}
          min={0.1}
          onChange={(next) => updateDesignTransform(id, { scale: [next, next, next] })}
          step={0.1}
          value={scale}
        />
        <LabeledSlider
          disabled={locked}
          display={`${degrees}°`}
          label="Rotation"
          max={360}
          onChange={(next) => updateDesignTransform(id, { rotation: [0, 0, toRadians(next)] })}
          value={degrees}
        />
        <LabeledSlider
          disabled={locked}
          display={`${Math.round(opacity * 100)}%`}
          label="Opacity"
          onChange={(next) => updateDesignOpacity(id, next / 100)}
          value={opacity * 100}
        />
        <Button
          className="w-full"
          disabled={locked}
          onClick={() => updateDesignTransform(id, { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] })}
          size="sm"
          variant="outline"
        >
          <RotateCcw data-icon="inline-start" />
          Reset Transform
        </Button>
      </div>
    </PanelSection>
  );
}
