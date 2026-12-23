import { useCallback, useRef, useState } from "react";

import { PLACEHOLDER_SVG } from "#/routes/(tools)/-shared/components/fallback-image";
import type { AppliedDesign, PrintAreaConfig } from "#/routes/(tools)/imprinter/-types";

import { useImprinter } from "./hooks/use-imprinter";

type DragState = {
  designId: string;
  originalPrintArea: string;
  startX: number;
  startY: number;
  initialPosition: [number, number, number];
} | null;

const CANVAS_SIZE = 600;
const PRINT_AREA_SIZE = 200;
const PRINT_AREA_GAP = 40;

function getPrintAreaPosition(index: number, total: number): { x: number; y: number } {
  const cols = Math.ceil(Math.sqrt(total));
  const row = Math.floor(index / cols);
  const col = index % cols;

  const totalWidth = cols * PRINT_AREA_SIZE + (cols - 1) * PRINT_AREA_GAP;
  const totalHeight = Math.ceil(total / cols) * PRINT_AREA_SIZE + (Math.ceil(total / cols) - 1) * PRINT_AREA_GAP;

  const startX = (CANVAS_SIZE - totalWidth) / 2;
  const startY = (CANVAS_SIZE - totalHeight) / 2;

  return {
    x: startX + col * (PRINT_AREA_SIZE + PRINT_AREA_GAP),
    y: startY + row * (PRINT_AREA_SIZE + PRINT_AREA_GAP),
  };
}

function DesignItem({
  design,
  printAreaPosition,
  isSelected,
  onSelect,
  onDragStart,
}: {
  design: AppliedDesign;
  printAreaPosition: { x: number; y: number };
  isSelected: boolean;
  onSelect: () => void;
  onDragStart: (e: React.PointerEvent, design: AppliedDesign) => void;
}) {
  const designSize = 60 * design.transform.scale[0];
  const offsetX = design.transform.position[0] * 50;
  const offsetY = -design.transform.position[1] * 50;

  const x = printAreaPosition.x + PRINT_AREA_SIZE / 2 + offsetX - designSize / 2;
  const y = printAreaPosition.y + PRINT_AREA_SIZE / 2 + offsetY - designSize / 2;

  const [imgFailed, setImgFailed] = useState(false);
  const coverId = design.designData?.coverId;
  if (!coverId) return null;
  const imageHref = coverId.startsWith("blob:") || coverId.startsWith("data:") ? coverId : `/assets/${coverId}/view`;

  return (
    <g
      className="cursor-move"
      onPointerDown={(e) => {
        onSelect();
        onDragStart(e, design);
      }}
    >
      <image
        height={designSize}
        href={imgFailed ? PLACEHOLDER_SVG : imageHref}
        onError={() => setImgFailed(true)}
        opacity={design.opacity}
        style={{
          transform: `rotate(${design.transform.rotation[2]}rad)`,
          transformOrigin: `${x + designSize / 2}px ${y + designSize / 2}px`,
        }}
        width={designSize}
        x={x}
        y={y}
      />
      {isSelected && (
        <rect
          fill="none"
          height={designSize + 4}
          stroke="var(--primary)"
          strokeDasharray="4 2"
          strokeWidth={2}
          width={designSize + 4}
          x={x - 2}
          y={y - 2}
        />
      )}
    </g>
  );
}

function PrintAreaBox({
  printArea,
  position,
  designs,
  selectedDesignId,
  onSelectDesign,
  onDragStart,
}: {
  printArea: PrintAreaConfig;
  position: { x: number; y: number };
  designs: AppliedDesign[];
  selectedDesignId: string | null;
  onSelectDesign: (id: string) => void;
  onDragStart: (e: React.PointerEvent, design: AppliedDesign) => void;
}) {
  return (
    <g>
      <rect
        fill="var(--muted)"
        height={PRINT_AREA_SIZE}
        rx={8}
        stroke="var(--border)"
        strokeWidth={1}
        width={PRINT_AREA_SIZE}
        x={position.x}
        y={position.y}
      />
      <text
        className="fill-muted-foreground text-xs font-medium"
        textAnchor="middle"
        x={position.x + PRINT_AREA_SIZE / 2}
        y={position.y + 20}
      >
        {printArea.name}
      </text>
      {designs.map((design) => (
        <DesignItem
          design={design}
          isSelected={design.id === selectedDesignId}
          key={design.id}
          onDragStart={onDragStart}
          onSelect={() => onSelectDesign(design.id)}
          printAreaPosition={position}
        />
      ))}
    </g>
  );
}

export function Imprinter2DView() {
  const {
    appliedDesigns,
    availablePrintAreas,
    selectedDesignId,
    selectDesign,
    updateDesignTransform,
    updateDesignPrintArea,
  } = useImprinter();
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragState, setDragState] = useState<DragState>(null);

  const printAreaMap = new Map<string, PrintAreaConfig>();
  availablePrintAreas.forEach((pa) => printAreaMap.set(pa.id, pa));

  const designsByPrintArea = new Map<string, AppliedDesign[]>();
  appliedDesigns
    .filter((d) => d.visible !== false)
    .forEach((design) => {
      const list = designsByPrintArea.get(design.printArea) || [];
      list.push(design);
      designsByPrintArea.set(design.printArea, list);
    });

  const printAreaPositions = availablePrintAreas.map((pa, index) => ({
    id: pa.id,
    position: getPrintAreaPosition(index, availablePrintAreas.length),
  }));

  const handleDragStart = useCallback((e: React.PointerEvent, design: AppliedDesign) => {
    e.preventDefault();
    setDragState({
      designId: design.id,
      originalPrintArea: design.printArea,
      startX: e.clientX,
      startY: e.clientY,
      initialPosition: [...design.transform.position],
    });
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragState) return;

      // The drawing shrinks to fit, so a pixel on screen is more than one unit in it
      const units = CANVAS_SIZE / (svgRef.current?.getBoundingClientRect().width || CANVAS_SIZE) / 50;
      const dx = (e.clientX - dragState.startX) * units;
      const dy = -(e.clientY - dragState.startY) * units;

      const newPosition: [number, number, number] = [
        dragState.initialPosition[0] + dx,
        dragState.initialPosition[1] + dy,
        dragState.initialPosition[2],
      ];

      updateDesignTransform(dragState.designId, { position: newPosition });
    },
    [dragState, updateDesignTransform],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!dragState || !svgRef.current) {
        setDragState(null);
        return;
      }

      const svgRect = svgRef.current.getBoundingClientRect();
      const pointerX = ((e.clientX - svgRect.left) / svgRect.width) * CANVAS_SIZE;
      const pointerY = ((e.clientY - svgRect.top) / svgRect.height) * CANVAS_SIZE;

      const targetArea = printAreaPositions.find(
        ({ position }) =>
          pointerX >= position.x &&
          pointerX <= position.x + PRINT_AREA_SIZE &&
          pointerY >= position.y &&
          pointerY <= position.y + PRINT_AREA_SIZE,
      );

      if (targetArea && targetArea.id !== dragState.originalPrintArea) {
        updateDesignPrintArea(dragState.designId, targetArea.id);
      }

      setDragState(null);
    },
    [dragState, printAreaPositions, updateDesignPrintArea],
  );

  const handlePointerCancel = useCallback(() => {
    setDragState(null);
  }, []);

  if (availablePrintAreas.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <p className="text-sm text-muted-foreground">This product has no print areas yet.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 items-center justify-center bg-muted/50 p-4 pt-16">
      <svg
        className="aspect-square max-h-full w-full max-w-[600px] touch-none rounded-lg border bg-background"
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerCancel}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        ref={svgRef}
        viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
      >
        {availablePrintAreas.map((printArea, index) => {
          const position = getPrintAreaPosition(index, availablePrintAreas.length);
          const designs = designsByPrintArea.get(printArea.id) || [];

          return (
            <PrintAreaBox
              designs={designs}
              key={printArea.id}
              onDragStart={handleDragStart}
              onSelectDesign={selectDesign}
              position={position}
              printArea={printArea}
              selectedDesignId={selectedDesignId}
            />
          );
        })}
      </svg>
    </div>
  );
}
