import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { useAutoSave } from "#/hooks/use-auto-save";
import { useServer } from "#/lib/providers/server";
import type { Design } from "#/lib/server/design";
import type { Imprint } from "#/lib/server/imprint";
import type { ProductResponse, ProductVariantResponse } from "#/lib/server/product";
import { CopyrightError } from "#/lib/server/request";

import type {
  AppliedDesign,
  ImageSource,
  ImprinterData,
  LeftPanelView,
  PlacementMode,
  PrintAreaConfig,
  SelectedProduct,
  TextSource,
  Tool,
  Transform3D,
} from "../../-types";
import { createPrint, restorePrint, toSavedPrint } from "../../-utils/print";
import { guessPrintAreas, toColorCode } from "../../-utils/product";

const IMPRINTER_DATA_VERSION = "1.1";
const MAX_HISTORY_SIZE = 50;

type HistoryAction = {
  type: "add" | "remove";
  print: AppliedDesign;
};

/** Takes a picture of the product, in the size it has on screen unless another is given. */
export type Capture = (size?: { width: number; height: number }) => Promise<Blob | null>;

type ImprinterOptions = {
  /** The design to place once someone has picked a product. */
  initialDesignId: string | null;
  initialImprint: Imprint | null;
  initialProductId?: string;
  initialVariantId?: string;
};

function useImprinterState({ initialDesignId, initialImprint, initialProductId, initialVariantId }: ImprinterOptions) {
  const { api } = useServer();

  const [availableProducts, setAvailableProducts] = useState<ProductResponse[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<SelectedProduct | null>(null);
  const [productColor, setProductColor] = useState("#ffffff");
  const [loadedPrintAreas, setLoadedPrintAreas] = useState<PrintAreaConfig[]>([]);

  const [appliedDesigns, setAppliedDesigns] = useState<AppliedDesign[]>([]);
  const [selectedDesignId, setSelectedDesignId] = useState<string | null>(null);
  const [pendingDesignId, setPendingDesignId] = useState(initialDesignId);
  const [undoStack, setUndoStack] = useState<HistoryAction[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryAction[]>([]);

  const [activeTool, setActiveTool] = useState<Tool>("select");
  const [activePrintArea, setActivePrintArea] = useState("front");
  const [placementMode, setPlacementMode] = useState<PlacementMode>("zone");
  const [leftPanelView, setLeftPanelView] = useState<LeftPanelView>(initialDesignId ? "products" : "designs");
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [imprintName, setImprintName] = useState(initialImprint?.name ?? "Untitled Imprint");
  // Saving before the imprint is restored would replace it with an empty one
  const [isOpened, setIsOpened] = useState(!initialImprint);
  /** Changes when the camera should frame the product again. */
  const [framing, setFraming] = useState(0);

  const captureRef = useRef<Capture | null>(null);

  const product = selectedProduct?.product;
  const availablePrintAreas = useMemo(
    () => (loadedPrintAreas.length > 0 ? loadedPrintAreas : guessPrintAreas(product?.name)),
    [loadedPrintAreas, product?.name],
  );

  useEffect(() => {
    if (!product?.id) return;

    api.printArea
      .getByProduct(product.id)
      .then((areas) =>
        setLoadedPrintAreas(
          areas.map(({ areaId, meshName, name, rayDirection }) => ({ id: areaId, meshName, name, rayDirection })),
        ),
      )
      .catch((error) => {
        console.error("Failed to load print areas:", error);
        setLoadedPrintAreas([]);
      });
  }, [api.printArea, product?.id]);

  const {
    id: imprintId,
    isDirty,
    lastSavedAt,
    saveNow: saveImprint,
    saveStatus,
    triggerAutoSave,
  } = useAutoSave({
    initialId: initialImprint?.id ?? null,
    name: imprintName,
    serialize: () => {
      if (!isOpened) return null;

      const data: ImprinterData = {
        version: IMPRINTER_DATA_VERSION,
        productId: product?.id ?? null,
        variantId: selectedProduct?.variant?.id ?? null,
        productColor,
        appliedDesigns: appliedDesigns.map(toSavedPrint),
      };
      return { data: JSON.stringify(data) };
    },
    onSave: async ({ data, id, name }) => {
      const previewId = await uploadPreview();
      if (id) {
        await api.imprint.updateImprint(id, { data, name, previewId });
        return id;
      }

      const imprint = await api.imprint.createImprint({ data, description: "Imprint configuration", name, previewId });
      window.history.replaceState(null, "", `/imprinter/${imprint.id}`);
      return imprint.id;
    },
  });

  async function uploadPreview() {
    try {
      const picture = await captureRef.current?.();
      if (!picture) return undefined;
      const file = new File([picture], `imprint-preview-${Date.now()}.png`, { type: "image/png" });
      return (await api.asset.uploadAsset(file, "Imprint preview", "preview")).id;
    } catch (error) {
      console.error("Failed to save the preview:", error);
      return undefined;
    }
  }

  function changeProductColor(color: string) {
    setProductColor(color);
    triggerAutoSave();
  }

  function renameImprint(name: string) {
    setImprintName(name);
    triggerAutoSave();
  }

  async function selectProduct(
    product: ProductResponse,
    variant: ProductVariantResponse | null = product.variants[0] ?? null,
  ) {
    setSelectedProduct({ product, variant });
    if (variant) setProductColor(toColorCode(variant.color));
    setActivePrintArea("front");

    if (pendingDesignId) {
      try {
        const design = await api.design.getDesign(pendingDesignId);
        const print = createPrint(design, { placementMode: "zone", printArea: "front", zIndex: 0 });
        setAppliedDesigns([print]);
        setSelectedDesignId(print.id);
      } catch (error) {
        console.error("Failed to load the design:", error);
      }
      setPendingDesignId(null);
    }

    triggerAutoSave();
  }

  function pushHistory(action: HistoryAction) {
    setUndoStack((prev) => [...prev.slice(1 - MAX_HISTORY_SIZE), action]);
    setRedoStack([]);
  }

  function addPrint(print: AppliedDesign) {
    pushHistory({ type: "add", print });
    setAppliedDesigns((prev) => [...prev, print]);
    setSelectedDesignId(print.id);
    triggerAutoSave();
  }

  /** Places something in the active print area, above everything else. */
  const placeOnProduct = (content: Design | ImageSource | TextSource) =>
    addPrint(createPrint(content, { placementMode, printArea: activePrintArea, zIndex: appliedDesigns.length }));

  async function placeFile(file: File) {
    try {
      const { id } = await api.asset.uploadAsset(file, undefined, "cover");
      placeOnProduct({ type: "image", assetId: id, name: file.name.replace(/\.[^.]+$/, "") });
    } catch (error) {
      console.error("Failed to upload the image:", error);
      toast.error(error instanceof CopyrightError ? error.message : "Failed to upload image.");
    }
  }

  function updateDesign(id: string, update: (design: AppliedDesign) => Partial<AppliedDesign>) {
    setAppliedDesigns((prev) => prev.map((design) => (design.id === id ? { ...design, ...update(design) } : design)));
    triggerAutoSave();
  }

  const updateDesignTransform = (id: string, transform: Partial<Transform3D>) =>
    updateDesign(id, (design) => ({ transform: { ...design.transform, ...transform } }));

  const updateDesignOpacity = (id: string, opacity: number) => updateDesign(id, () => ({ opacity }));

  const updateDesignPrintArea = (id: string, printArea: string) =>
    updateDesign(id, ({ transform }) => ({ printArea, transform: { ...transform, position: [0, 0, 0] } }));

  /** Moves a layer to a point on the product, given as an offset from the middle of its print area. */
  const moveDesignTo = (id: string, printArea: string, position: Transform3D["position"]) =>
    updateDesign(id, ({ transform }) => ({ printArea, transform: { ...transform, position } }));

  const renameDesign = (id: string, name: string) => updateDesign(id, () => ({ name }));

  const toggleDesignVisibility = (id: string) => updateDesign(id, ({ visible }) => ({ visible: !visible }));

  const toggleDesignLock = (id: string) => updateDesign(id, ({ locked }) => ({ locked: !locked }));

  function removeDesign(id: string) {
    const print = appliedDesigns.find((design) => design.id === id);
    if (!print) return;
    pushHistory({ type: "remove", print });
    setAppliedDesigns((prev) => prev.filter((design) => design.id !== id));
    if (selectedDesignId === id) setSelectedDesignId(null);
    triggerAutoSave();
  }

  function duplicateDesign(id: string) {
    const original = appliedDesigns.find((design) => design.id === id);
    if (!original) return;
    const [x, y, z] = original.transform.position;
    addPrint({
      ...original,
      id: crypto.randomUUID(),
      zIndex: appliedDesigns.length,
      transform: { ...original.transform, position: [x + 0.05, y - 0.05, z] },
    });
  }

  /** Swaps a layer with the one above it (1) or below it (-1). */
  function moveDesign(id: string, offset: 1 | -1) {
    setAppliedDesigns((prev) => {
      const index = prev.findIndex((design) => design.id === id);
      const other = index + offset;
      if (index < 0 || other < 0 || other >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[other]] = [next[other], next[index]];
      return next.map((design, zIndex) => ({ ...design, zIndex }));
    });
    triggerAutoSave();
  }

  function showChange(type: HistoryAction["type"], print: AppliedDesign) {
    setAppliedDesigns((prev) => (type === "add" ? [...prev, print] : prev.filter((design) => design.id !== print.id)));
    triggerAutoSave();
  }

  function undo() {
    const action = undoStack.at(-1);
    if (!action) return;
    setUndoStack(undoStack.slice(0, -1));
    setRedoStack([...redoStack, action]);
    showChange(action.type === "add" ? "remove" : "add", action.print);
  }

  function redo() {
    const action = redoStack.at(-1);
    if (!action) return;
    setRedoStack(redoStack.slice(0, -1));
    setUndoStack([...undoStack, action]);
    showChange(action.type, action.print);
  }

  const resetCamera = () => setFraming((prev) => prev + 1);

  /** Downloads a picture of the product. */
  async function exportRender(size: { width: number; height: number }, label = `${size.width}x${size.height}`) {
    const picture = await captureRef.current?.(size);
    if (!picture) return;
    const url = URL.createObjectURL(picture);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${imprintName || "render"}-${label}.png`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const restoreImprint = useCallback(
    async (imprint: Imprint, products: ProductResponse[]) => {
      const data = (JSON.parse(imprint.data) ?? {}) as Partial<ImprinterData>;
      const product = products.find(({ id }) => id === (data.productId ?? imprint.productId));
      const variant = product?.variants.find(({ id }) => id === data.variantId) ?? null;

      setProductColor(data.productColor || "#ffffff");
      if (product) setSelectedProduct({ product, variant });

      const prints = await Promise.all(
        (data.appliedDesigns ?? []).map((saved) => restorePrint(saved, api.design.getDesign)),
      );
      setAppliedDesigns(prints.filter((print) => print !== null));
      setIsOpened(true);
    },
    [api.design],
  );

  const hasOpened = useRef(false);

  useEffect(() => {
    if (hasOpened.current) return;
    hasOpened.current = true;

    async function open() {
      const products = (await api.product.getProducts()).filter(({ modelId }) => modelId);
      setAvailableProducts(products);
      if (initialImprint) return restoreImprint(initialImprint, products);

      const product = products.find(({ id }) => id === initialProductId);
      if (!product) return;
      const variant = product.variants.find(({ id }) => id === initialVariantId) ?? null;
      setSelectedProduct({ product, variant });
      if (variant) setProductColor(toColorCode(variant.color));
    }

    open().catch((error) => {
      console.error("Failed to open the imprinter:", error);
      toast.error("Failed to open the imprinter. Reload the page to try again.");
    });
  }, [api.product, initialImprint, initialProductId, initialVariantId, restoreImprint]);

  return {
    activePrintArea,
    activeTool,
    appliedDesigns,
    availablePrintAreas,
    availableProducts,
    canRedo: redoStack.length > 0,
    canUndo: undoStack.length > 0,
    captureRef,
    framing,
    imprintId,
    imprintName,
    isDirty,
    lastSavedAt,
    leftPanelView,
    pendingDesignId,
    placementMode,
    productColor,
    rightPanelOpen,
    saveStatus,
    selectedDesignId,
    selectedProduct,
    changeProductColor,
    duplicateDesign,
    exportRender,
    moveDesign,
    moveDesignTo,
    placeFile,
    placeOnProduct,
    redo,
    removeDesign,
    renameDesign,
    renameImprint,
    resetCamera,
    saveImprint,
    selectDesign: setSelectedDesignId,
    selectProduct,
    setActivePrintArea,
    setActiveTool,
    setLeftPanelView,
    setPlacementMode,
    setRightPanelOpen,
    toggleDesignLock,
    toggleDesignVisibility,
    undo,
    updateDesignOpacity,
    updateDesignPrintArea,
    updateDesignTransform,
  };
}

const ImprinterContext = createContext<ReturnType<typeof useImprinterState> | null>(null);

export function ImprinterProvider({ children, ...options }: ImprinterOptions & { children: ReactNode }) {
  return <ImprinterContext.Provider value={useImprinterState(options)}>{children}</ImprinterContext.Provider>;
}

export function useImprinter() {
  const context = useContext(ImprinterContext);
  if (!context) throw new Error("useImprinter must be used within ImprinterProvider");
  return context;
}
