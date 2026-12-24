import { type PointerEvent, useRef, useState } from "react";

import { PLACEHOLDER_SVG } from "#/components/fallback-image";

import type { AppliedDesign, PrintAreaConfig } from "../-types";
import { getCoverUrl } from "../-utils/print";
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
  onDragStart: (event: PointerEvent, design: AppliedDesign) => void;
}) {
  const designSize = 60 * design.transform.scale[0];
  const offsetX = design.transform.position[0] * 50;
  const offsetY = -design.transform.position[1] * 50;

  const x = printAreaPosition.x + PRINT_AREA_SIZE / 2 + offsetX - designSize / 2;
  const y = printAreaPosition.y + PRINT_AREA_SIZE / 2 + offsetY - designSize / 2;

  const [imgFailed, setImgFailed] = useState(false);
  const coverUrl = getCoverUrl(design);
  if (!coverUrl) return null;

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
        href={imgFailed ? PLACEHOLDER_SVG : coverUrl}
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
          stroke="var(--ring)"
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
  onDragStart: (event: PointerEvent, design: AppliedDesign) => void;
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

  const printAreas = availablePrintAreas.map((printArea, index) => ({
    printArea,
    position: getPrintAreaPosition(index, availablePrintAreas.length),
    designs: appliedDesigns.filter((design) => design.visible && design.printArea === printArea.id),
  }));

  function handleDragStart(event: PointerEvent, design: AppliedDesign) {
    event.preventDefault();
    setDragState({
      designId: design.id,
      originalPrintArea: design.printArea,
      startX: event.clientX,
      startY: event.clientY,
      initialPosition: design.transform.position,
    });
  }

  function handlePointerMove(event: PointerEvent) {
    if (!dragState) return;

    // The drawing shrinks to fit, so a pixel on screen is more than one unit in it
    const units = CANVAS_SIZE / (svgRef.current?.getBoundingClientRect().width || CANVAS_SIZE) / 50;
    const [x, y, z] = dragState.initialPosition;
    updateDesignTransform(dragState.designId, {
      position: [x + (event.clientX - dragState.startX) * units, y - (event.clientY - dragState.startY) * units, z],
    });
  }

  function handlePointerUp(event: PointerEvent) {
    setDragState(null);
    if (!dragState || !svgRef.current) return;

    const rect = svgRef.current.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * CANVAS_SIZE;
    const y = ((event.clientY - rect.top) / rect.height) * CANVAS_SIZE;
    const target = printAreas.find(
      ({ position }) =>
        x >= position.x && x <= position.x + PRINT_AREA_SIZE && y >= position.y && y <= position.y + PRINT_AREA_SIZE,
    )?.printArea.id;

    if (target && target !== dragState.originalPrintArea) updateDesignPrintArea(dragState.designId, target);
  }

  const handlePointerCancel = () => setDragState(null);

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
        {printAreas.map(({ designs, position, printArea }) => (
          <PrintAreaBox
            designs={designs}
            key={printArea.id}
            onDragStart={handleDragStart}
            onSelectDesign={selectDesign}
            position={position}
            printArea={printArea}
            selectedDesignId={selectedDesignId}
          />
        ))}
      </svg>
    </div>
  );
}
