import type { Design } from "#/lib/server/design";
import type { ProductResponse, ProductVariantResponse } from "#/lib/server/product";

export type PrintAreaConfig = {
  id: string;
  name: string;
  meshName?: string | null;
  rayDirection: [number, number, number];
};

export type SelectedProduct = {
  product: ProductResponse;
  variant: ProductVariantResponse | null;
};

export type Transform3D = {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
};

export type TextSource = {
  type: "text";
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
};

export type ImageSource = {
  type: "image";
  assetId: string;
  name: string;
};

/** What a print shows: a design from the library, an uploaded image, or text. */
export type PrintSource = { type: "design"; designId: string } | ImageSource | TextSource;

export type PlacementMode = "zone" | "free";

export type AppliedDesign = {
  id: string;
  name: string;
  designId: string;
  designData: Pick<Design, "id" | "name" | "coverId">;
  printArea: string;
  transform: Transform3D;
  opacity: number;
  zIndex: number;
  visible: boolean;
  locked: boolean;
  placementMode: PlacementMode;
  source: PrintSource;
};

/** A print as it is saved. Imprints from before layers, on 2026-02-16, hold only designs and lack the newer fields. */
export type SavedPrint = Omit<AppliedDesign, "locked" | "name" | "placementMode" | "source" | "visible" | "zIndex"> &
  Partial<AppliedDesign>;

/** An imprint's `data`, as it is saved. */
export type ImprinterData = {
  version: string;
  productId: string | null;
  variantId: string | null;
  productColor: string;
  appliedDesigns: SavedPrint[];
};

export type Tool = "select" | "text";

export type LeftPanelView = "designs" | "assets" | "products" | null;

export type ExportPreset = {
  label: string;
  width: number;
  height: number;
};

export const EXPORT_PRESETS: ExportPreset[] = [
  { label: "Standard (1080p)", width: 1920, height: 1080 },
  { label: "High (2K)", width: 2560, height: 1440 },
  { label: "Ultra (4K)", width: 3840, height: 2160 },
  { label: "Square (1080)", width: 1080, height: 1080 },
  { label: "Square (2160)", width: 2160, height: 2160 },
];
