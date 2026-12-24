import { Canvas } from "fabric";
import { useEffect, useRef } from "react";

import { CanvasContextMenu } from "./canvas-context-menu";
import { useDesigner } from "./hooks/use-designer";

const SNAP_DISTANCE = 8;

/** Finds the smallest move that lines up one of the positions with a guide, if one is close enough. */
function getSnapOffset(positions: number[], guides: number[]) {
  const offsets = positions.flatMap((position) => guides.map((guide) => guide - position));
  const nearest = offsets.reduce((best, offset) => (Math.abs(offset) < Math.abs(best) ? offset : best), Infinity);
  return Math.abs(nearest) <= SNAP_DISTANCE ? nearest : 0;
}

const getAnchors = (start: number, length: number) => [start, start + length / 2, start + length];

export function DesignerCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<Canvas | null>(null);

  const { setCanvas, canvasSize, fitToScreen, zoom, snappingEnabled, setSelectedObjects, saveHistory, updateLayers } =
    useDesigner();

  // The canvas listeners below are added once, so they reach the current callbacks through this
  const callbacksRef = useRef({ saveHistory, updateLayers });
  useEffect(() => {
    callbacksRef.current = { saveHistory, updateLayers };
  }, [saveHistory, updateLayers]);

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = new Canvas(canvasRef.current, {
      width: canvasSize.width,
      height: canvasSize.height,
      backgroundColor: "#ffffff",
      selection: true,
      preserveObjectStacking: true,
      // Lets a right-click reach the context menu around the canvas
      stopContextMenu: false,
    });

    fabricRef.current = canvas;
    setCanvas(canvas);

    canvas.on("selection:created", ({ selected }) => setSelectedObjects(selected));
    canvas.on("selection:updated", ({ selected }) => setSelectedObjects(selected));
    canvas.on("selection:cleared", () => setSelectedObjects([]));
    canvas.on("contextmenu", ({ target }) => {
      // Fabric selects with the left button only, and the menu acts on the selection
      if (!target?.selectable || target === canvas.getActiveObject()) return;

      canvas.setActiveObject(target);
      canvas.requestRenderAll();
    });
    canvas.on("object:modified", () => callbacksRef.current.saveHistory());
    canvas.on("path:created", () => callbacksRef.current.saveHistory());
    canvas.on("object:added", () => callbacksRef.current.updateLayers());
    canvas.on("object:removed", () => callbacksRef.current.updateLayers());

    return () => {
      canvas.dispose();
      fabricRef.current = null;
      setCanvas(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Shows the whole design when it opens and when its size changes
  useEffect(() => fitToScreen(), [fitToScreen]);

  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    canvas.setZoom(zoom);
    canvas.setDimensions({ width: canvasSize.width * zoom, height: canvasSize.height * zoom });
    canvas.renderAll();
  }, [zoom, canvasSize]);

  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || !snappingEnabled) return;

    return canvas.on("object:moving", ({ target }) => {
      const others = canvas
        .getObjects()
        .filter((object) => object !== target && object.visible)
        .map((object) => object.getBoundingRect());
      const bounds = target.getBoundingRect();
      const x = getSnapOffset(getAnchors(bounds.left, bounds.width), [
        ...getAnchors(0, canvasSize.width),
        ...others.flatMap(({ left, width }) => getAnchors(left, width)),
      ]);
      const y = getSnapOffset(getAnchors(bounds.top, bounds.height), [
        ...getAnchors(0, canvasSize.height),
        ...others.flatMap(({ height, top }) => getAnchors(top, height)),
      ]);
      if (x === 0 && y === 0) return;

      target.set({ left: target.left + x, top: target.top + y });
      target.setCoords();
    });
  }, [canvasSize, snappingEnabled]);

  return (
    <CanvasContextMenu>
      <div className="flex min-w-0 flex-1 overflow-auto bg-muted" data-canvas-container>
        <div className="m-auto shrink-0 p-4 md:p-8">
          <div
            className="relative bg-white shadow-xl ring-1 ring-black/10"
            style={{ width: canvasSize.width * zoom, height: canvasSize.height * zoom }}
          >
            <canvas ref={canvasRef} />
          </div>
        </div>
      </div>
    </CanvasContextMenu>
  );
}
