import {
  ActiveSelection,
  type Canvas,
  Circle,
  FabricImage,
  type FabricObject,
  Group,
  Line,
  PencilBrush,
  Rect,
  Textbox,
  Triangle,
} from "fabric";
import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useAutoSave } from "#/hooks/use-auto-save";
import { useServer } from "#/lib/providers/server";
import type { Design } from "#/lib/server/design";
import type { GeneratedImageData } from "#/lib/server/generate";

import {
  type AlignmentType,
  type ArtStyle,
  type CanvasSize,
  DEFAULT_CANVAS_SIZE,
  DESIGN_DATA_VERSION,
  type DistributionType,
  type ExportFormat,
  type LayerItem,
  type ToolType,
} from "../../-types";
import { anchorTopLeft, restoreCanvas } from "../../-utils/fabric";

const MAX_HISTORY_SIZE = 50;
const COVER_INTERVAL_MS = 15_000;

const getWidth = (object: FabricObject) => object.width * object.scaleX;
const getHeight = (object: FabricObject) => object.height * object.scaleY;

function download(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
}

function useDesignerState(initialDesign: Design | null) {
  const { api } = useServer();

  const [canvas, setCanvas] = useState<Canvas | null>(null);
  const [selectedObjects, setSelectedObjects] = useState<FabricObject[]>([]);
  const [layers, setLayers] = useState<LayerItem[]>([]);
  const [activeTool, setActiveTool] = useState<ToolType>("select");
  const [canvasSize, setCanvasSize] = useState<CanvasSize>(DEFAULT_CANVAS_SIZE);
  const [zoom, setZoom] = useState(0.25);
  const [snappingEnabled, setSnappingEnabled] = useState(true);
  const [designName, setDesignName] = useState(initialDesign?.name ?? "Untitled Design");
  const [clipboard, setClipboard] = useState<FabricObject[]>([]);
  const [history, setHistory] = useState<{ entries: string[]; index: number }>({ entries: [], index: -1 });
  const isRestoringRef = useRef(false);
  // Saving before the design is on the canvas would replace it with an empty one
  const [isOpened, setIsOpened] = useState(!initialDesign);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImageData[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);

  const canUndo = history.index > 0;
  const canRedo = history.index < history.entries.length - 1;

  // A cover is large, so most saves go without one. The imprinter prints it, so an edit that misses its turn
  // saves again once the time is up.
  const lastCoverTimeRef = useRef(0);
  const coverTimeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(coverTimeoutRef.current), []);

  const {
    id: designId,
    isDirty,
    lastSavedAt,
    saveNow,
    saveStatus,
    triggerAutoSave,
  } = useAutoSave({
    initialId: initialDesign?.id ?? null,
    name: designName,
    serialize: () => {
      if (!canvas || !isOpened) return null;

      clearTimeout(coverTimeoutRef.current);
      const wait = lastCoverTimeRef.current + COVER_INTERVAL_MS - Date.now();
      if (wait > 0) coverTimeoutRef.current = setTimeout(triggerAutoSave, wait);
      else lastCoverTimeRef.current = Date.now();

      return {
        // Half the design's size, whatever the zoom
        cover: wait > 0 ? undefined : canvas.toDataURL({ format: "png", multiplier: 0.5 / canvas.getZoom() }),
        data: JSON.stringify({
          version: DESIGN_DATA_VERSION,
          canvasSize,
          backgroundColor: canvas.backgroundColor,
          objects: canvas.toJSON().objects,
        }),
      };
    },
    onSave: async ({ cover, data, id, name }) => {
      if (id) {
        await api.design.updateDesign(id, { cover, data, name });
        return id;
      }

      const design = await api.design.createDesign({ cover, data, name });
      window.history.replaceState(null, "", `/designer/${design.id}`);
      return design.id;
    },
  });

  function saveDesign(options?: Parameters<typeof saveNow>[0]) {
    lastCoverTimeRef.current = 0;
    return saveNow(options);
  }

  const updateLayers = useCallback(() => {
    if (!canvas) return;

    const layers = canvas.getObjects().map((object, index) => ({
      id: object.id || `layer-${index}`,
      name: object.name || `${object.type} ${index + 1}`,
      type: object.type,
      visible: object.visible,
      locked: !object.selectable,
      object,
    }));
    setLayers(layers.reverse());
  }, [canvas]);

  const recordHistory = useCallback(() => {
    if (!canvas) return;

    const entry = JSON.stringify(canvas);
    setHistory(({ entries, index }) => {
      const next = [...entries.slice(0, index + 1), entry].slice(-MAX_HISTORY_SIZE);
      return { entries: next, index: next.length - 1 };
    });
  }, [canvas]);

  /** Records a finished change, so it can be undone and is saved. */
  const saveHistory = useCallback(() => {
    if (isRestoringRef.current) return;

    updateLayers();
    recordHistory();
    triggerAutoSave();
  }, [recordHistory, triggerAutoSave, updateLayers]);

  async function moveInHistory(offset: 1 | -1) {
    const entry = history.entries[history.index + offset];
    if (!canvas || !entry) return;

    isRestoringRef.current = true;
    await restoreCanvas(canvas, entry);
    isRestoringRef.current = false;
    setHistory((prev) => ({ ...prev, index: prev.index + offset }));
    triggerAutoSave();
  }

  function renameLayer(layerId: string, name: string) {
    const layer = layers.find(({ id }) => id === layerId);
    if (!layer) return;

    layer.object.name = name;
    saveHistory();
  }

  /** Changes the canvas, draws it again, and records the change. */
  function change(update: (canvas: Canvas) => void) {
    if (!canvas) return;

    update(canvas);
    canvas.renderAll();
    saveHistory();
  }

  function select(canvas: Canvas, objects: FabricObject[]) {
    canvas.setActiveObject(objects.length === 1 ? objects[0] : new ActiveSelection(objects, { canvas }));
  }

  function addObject(object: FabricObject, type: string, name: string) {
    object.id = `${type}-${Date.now()}`;
    object.name = name;
    change((canvas) => {
      canvas.add(object);
      canvas.setActiveObject(object);
    });
  }

  const center = { x: canvasSize.width / 2, y: canvasSize.height / 2 };
  const shapePosition = { left: center.x - 100, top: center.y - 100 };

  const addText = (text = "Double-click to edit") =>
    addObject(
      new Textbox(text, {
        left: center.x - 100,
        top: center.y - 20,
        width: 200,
        fontSize: 48,
        fontFamily: "Inter, sans-serif",
        fill: "#000000",
        textAlign: "center",
      }),
      "text",
      "Text Layer",
    );

  const addRectangle = () =>
    addObject(
      new Rect({
        ...shapePosition,
        width: 200,
        height: 200,
        fill: "#3b82f6",
        stroke: "#1d4ed8",
        strokeWidth: 2,
        rx: 8,
        ry: 8,
      }),
      "rect",
      "Rectangle",
    );

  const addCircle = () =>
    addObject(
      new Circle({ ...shapePosition, radius: 100, fill: "#10b981", stroke: "#059669", strokeWidth: 2 }),
      "circle",
      "Circle",
    );

  const addTriangle = () =>
    addObject(
      new Triangle({ ...shapePosition, width: 200, height: 200, fill: "#f59e0b", stroke: "#d97706", strokeWidth: 2 }),
      "triangle",
      "Triangle",
    );

  const addLine = () =>
    addObject(
      new Line([center.x - 100, center.y, center.x + 100, center.y], { stroke: "#000000", strokeWidth: 4 }),
      "line",
      "Line",
    );

  async function addImage(url: string) {
    try {
      const image = await FabricImage.fromURL(url, { crossOrigin: "anonymous" });
      const { height, width } = image;
      const scale = Math.min((canvasSize.width * 0.8) / width, (canvasSize.height * 0.8) / height, 1);
      image.set({
        left: center.x - (width * scale) / 2,
        top: center.y - (height * scale) / 2,
        scaleX: scale,
        scaleY: scale,
      });
      addObject(image, "image", "Image");
    } catch (error) {
      console.error("Failed to load the image into the canvas:", error);
    }
  }

  function setDrawingMode(isEnabled: boolean) {
    if (!canvas) return;

    canvas.isDrawingMode = isEnabled;
    if (isEnabled) {
      const brush = new PencilBrush(canvas);
      brush.color = "#000000";
      brush.width = 5;
      canvas.freeDrawingBrush = brush;
    }
    canvas.renderAll();
  }

  function deleteSelected() {
    const objects = canvas?.getActiveObjects() ?? [];
    if (objects.length === 0) return;

    change((canvas) => {
      canvas.discardActiveObject();
      canvas.remove(...objects);
    });
  }

  /** Adds copies a little below and beside the originals, and selects them. */
  async function addCopies(objects: FabricObject[]) {
    canvas?.discardActiveObject();
    const copies = await Promise.all(objects.map((object) => object.clone()));

    change((canvas) => {
      for (const copy of copies) {
        copy.set({ left: copy.left + 20, top: copy.top + 20 });
        copy.id = `copy-${crypto.randomUUID()}`;
        canvas.add(copy);
      }
      select(canvas, copies);
    });
    return copies;
  }

  async function duplicateSelected() {
    const objects = canvas?.getActiveObjects() ?? [];
    if (objects.length > 0) await addCopies(objects);
  }

  async function copySelected() {
    const objects = canvas?.getActiveObjects() ?? [];
    if (objects.length > 0) setClipboard(await Promise.all(objects.map((object) => object.clone())));
  }

  async function cutSelected() {
    await copySelected();
    deleteSelected();
  }

  async function paste() {
    if (clipboard.length === 0) return;

    // The next paste lands beside this one
    const copies = await addCopies(clipboard);
    setClipboard(await Promise.all(copies.map((copy) => copy.clone())));
  }

  function groupSelected() {
    const selection = canvas?.getActiveObject();
    if (!(selection instanceof ActiveSelection)) return;

    const objects = selection.removeAll();
    canvas?.discardActiveObject();
    canvas?.remove(...objects);
    addObject(new Group(objects), "group", "Group");
  }

  function ungroupSelected() {
    const group = canvas?.getActiveObject();
    if (!(group instanceof Group) || group instanceof ActiveSelection) return;

    change((canvas) => {
      const objects = group.removeAll();
      canvas.discardActiveObject();
      canvas.remove(group);
      for (const object of objects) {
        anchorTopLeft(object);
        canvas.add(object);
      }
      select(canvas, objects);
    });
  }

  function selectAll() {
    const objects = canvas?.getObjects() ?? [];
    if (!canvas || objects.length === 0) return;

    canvas.discardActiveObject();
    canvas.setActiveObject(new ActiveSelection(objects, { canvas }));
    canvas.renderAll();
  }

  function deselectAll() {
    canvas?.discardActiveObject();
    canvas?.renderAll();
  }

  function alignObjects(alignment: AlignmentType) {
    const objects = canvas?.getActiveObjects() ?? [];
    if (objects.length < 2) return;

    const left = Math.min(...objects.map((object) => object.left));
    const top = Math.min(...objects.map((object) => object.top));
    const right = Math.max(...objects.map((object) => object.left + getWidth(object)));
    const bottom = Math.max(...objects.map((object) => object.top + getHeight(object)));

    change(() => {
      for (const object of objects) {
        if (alignment === "left") object.set({ left });
        else if (alignment === "center") object.set({ left: (left + right - getWidth(object)) / 2 });
        else if (alignment === "right") object.set({ left: right - getWidth(object) });
        else if (alignment === "top") object.set({ top });
        else if (alignment === "middle") object.set({ top: (top + bottom - getHeight(object)) / 2 });
        else object.set({ top: bottom - getHeight(object) });
      }
    });
  }

  /** Leaves the first and last object in place, and puts equal gaps between the rest. */
  function distributeObjects(distribution: DistributionType) {
    const edge = distribution === "horizontal" ? "left" : "top";
    const getLength = distribution === "horizontal" ? getWidth : getHeight;
    const objects = [...(canvas?.getActiveObjects() ?? [])].sort((a, b) => a[edge] - b[edge]);
    if (objects.length < 3) return;

    const last = objects[objects.length - 1];
    const total = last[edge] + getLength(last) - objects[0][edge];
    const filled = objects.reduce((sum, object) => sum + getLength(object), 0);
    const gap = (total - filled) / (objects.length - 1);

    change(() => {
      let position = objects[0][edge];
      for (const object of objects) {
        object.set({ [edge]: position });
        position += getLength(object) + gap;
      }
    });
  }

  function reorderSelected(move: (canvas: Canvas, object: FabricObject) => void) {
    const object = canvas?.getActiveObject();
    if (object) change((canvas) => move(canvas, object));
  }

  function exportCanvas(format: ExportFormat) {
    if (!canvas) return;

    const multiplier = 1 / canvas.getZoom();
    const getUrl = {
      png: () => canvas.toDataURL({ format: "png", multiplier }),
      jpg: () => canvas.toDataURL({ format: "jpeg", multiplier, quality: 0.9 }),
      svg: () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(canvas.toSVG())}`,
      json: () => `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(canvas, null, 2))}`,
    }[format];
    download(getUrl(), `${designName}-${Date.now()}.${format}`);
  }

  const clearCanvas = () =>
    change((canvas) => {
      canvas.clear();
      canvas.backgroundColor = "#ffffff";
    });

  const fitToScreen = useCallback(() => {
    const container = document.querySelector("[data-canvas-container]");
    if (!container) return;

    const { height, width } = container.getBoundingClientRect();
    const padding = width < 640 ? 40 : 80;
    const fit = Math.min((width - padding) / canvasSize.width, (height - padding) / canvasSize.height, 1);
    setZoom(Math.max(fit, 0.05));
  }, [canvasSize]);

  function resizeDesign(size: CanvasSize, scaleContent: boolean) {
    const scaleX = size.width / canvasSize.width;
    const scaleY = size.height / canvasSize.height;

    setCanvasSize(size);
    change((canvas) => {
      if (scaleContent) {
        for (const object of canvas.getObjects()) {
          object.set({
            left: object.left * scaleX,
            top: object.top * scaleY,
            scaleX: object.scaleX * scaleX,
            scaleY: object.scaleY * scaleY,
          });
          object.setCoords();
        }
      }
      canvas.setDimensions(size);
    });
  }

  async function generateImage(prompt: string, style?: ArtStyle) {
    setIsGenerating(true);
    try {
      const { assetId, promptRewritten, rewriteExplanation } = await api.generate.generateImage(prompt, style);
      const image = { id: assetId, prompt, style, type: "image/png", createdAt: new Date().toISOString() };
      setGeneratedImages((prev) => [image, ...prev]);
      return { promptRewritten, rewriteExplanation };
    } finally {
      setIsGenerating(false);
    }
  }

  useEffect(() => {
    api.generate
      .getGeneratedImages()
      .then(setGeneratedImages)
      .catch((error) => console.error("Failed to load generated images:", error));
  }, [api.generate]);

  const hasOpenedRef = useRef(false);

  useEffect(() => {
    if (!canvas || hasOpenedRef.current) return;
    hasOpenedRef.current = true;

    async function open(canvas: Canvas) {
      if (initialDesign) {
        const { backgroundColor, canvasSize, objects } = JSON.parse(initialDesign.data);
        if (canvasSize) {
          setCanvasSize(canvasSize);
          canvas.setDimensions(canvasSize);
        }
        await restoreCanvas(canvas, { background: backgroundColor || "#ffffff", objects: objects || [] });
        setIsOpened(true);
      }
      // The first undo returns to how the design opened
      recordHistory();
    }

    open(canvas).catch((error) => {
      console.error("Failed to open the design:", error);
      toast.error("Failed to open the design. Reload the page to try again.");
    });
  }, [canvas, initialDesign, recordHistory]);

  return {
    activeTool,
    canRedo,
    canUndo,
    canvas,
    canvasSize,
    designId,
    designName,
    generatedImages,
    isDirty,
    isGenerating,
    lastSavedAt,
    layers,
    saveStatus,
    selectedObjects,
    snappingEnabled,
    zoom,
    addCircle,
    addImage,
    addLine,
    addRectangle,
    addText,
    addTriangle,
    alignObjects,
    bringForward: () => reorderSelected((canvas, object) => canvas.bringObjectForward(object)),
    bringToFront: () => reorderSelected((canvas, object) => canvas.bringObjectToFront(object)),
    clearCanvas,
    copySelected,
    cutSelected,
    deleteSelected,
    deselectAll,
    distributeObjects,
    duplicateSelected,
    exportCanvas,
    fitToScreen,
    generateImage,
    groupSelected,
    paste,
    redo: () => moveInHistory(1),
    renameLayer,
    resetZoom: () => setZoom(1),
    resizeDesign,
    saveDesign,
    saveHistory,
    selectAll,
    sendBackward: () => reorderSelected((canvas, object) => canvas.sendObjectBackwards(object)),
    sendToBack: () => reorderSelected((canvas, object) => canvas.sendObjectToBack(object)),
    setActiveTool,
    setCanvas,
    setDesignName,
    setDrawingMode,
    setSelectedObjects,
    setSnappingEnabled,
    setZoom,
    triggerAutoSave,
    undo: () => moveInHistory(-1),
    ungroupSelected,
    updateLayers,
    zoomIn: () => setZoom((prev) => Math.min(prev * 1.25, 5)),
    zoomOut: () => setZoom((prev) => Math.max(prev / 1.25, 0.1)),
  };
}

const DesignerContext = createContext<ReturnType<typeof useDesignerState> | null>(null);

export function DesignerProvider({ children, initialDesign }: { children: ReactNode; initialDesign: Design | null }) {
  return <DesignerContext.Provider value={useDesignerState(initialDesign)}>{children}</DesignerContext.Provider>;
}

export function useDesigner() {
  const context = useContext(DesignerContext);
  if (!context) throw new Error("useDesigner must be used within a DesignerProvider");
  return context;
}
