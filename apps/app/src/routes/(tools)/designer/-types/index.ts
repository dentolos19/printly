import type { FabricObject } from "fabric";

export type CanvasSize = {
  width: number;
  height: number;
};

export type CanvasPreset = CanvasSize & { name: string };

export type LayerItem = {
  id: string;
  name: string;
  type: string;
  visible: boolean;
  locked: boolean;
  object: FabricObject;
};

export type ToolType =
  | "select"
  | "text"
  | "rectangle"
  | "circle"
  | "triangle"
  | "line"
  | "assets"
  | "draw"
  | "shapes"
  | "stickers"
  | "ai-generator";

export type AlignmentType = "left" | "center" | "right" | "top" | "middle" | "bottom";

export type DistributionType = "horizontal" | "vertical";

export type ExportFormat = "png" | "jpg" | "svg" | "json";

export const BLEND_MODES: { value: GlobalCompositeOperation | "normal"; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "multiply", label: "Multiply" },
  { value: "screen", label: "Screen" },
  { value: "overlay", label: "Overlay" },
  { value: "darken", label: "Darken" },
  { value: "lighten", label: "Lighten" },
  { value: "color-dodge", label: "Color Dodge" },
  { value: "color-burn", label: "Color Burn" },
  { value: "hard-light", label: "Hard Light" },
  { value: "soft-light", label: "Soft Light" },
  { value: "difference", label: "Difference" },
  { value: "exclusion", label: "Exclusion" },
];

export type ArtStyle =
  | "realistic"
  | "abstract"
  | "cartoon"
  | "anime"
  | "watercolor"
  | "oil-painting"
  | "sketch"
  | "pixel-art"
  | "3d-render"
  | "minimalist";

export const ART_STYLES: { value: ArtStyle; label: string; description: string }[] = [
  { value: "realistic", label: "Realistic", description: "Photorealistic imagery" },
  { value: "abstract", label: "Abstract", description: "Non-representational art" },
  { value: "cartoon", label: "Cartoon", description: "Fun cartoon style" },
  { value: "anime", label: "Anime", description: "Japanese animation style" },
  { value: "watercolor", label: "Watercolor", description: "Soft watercolor painting" },
  { value: "oil-painting", label: "Oil Painting", description: "Classic oil painting" },
  { value: "sketch", label: "Sketch", description: "Pencil drawing style" },
  { value: "pixel-art", label: "Pixel Art", description: "Retro pixel graphics" },
  { value: "3d-render", label: "3D Render", description: "3D rendered graphics" },
  { value: "minimalist", label: "Minimalist", description: "Clean minimal design" },
];

export const CANVAS_PRESETS: Record<string, CanvasPreset[]> = {
  "Social Media": [
    { name: "Instagram Post", width: 1080, height: 1080 },
    { name: "Instagram Story", width: 1080, height: 1920 },
    { name: "Facebook Post", width: 1200, height: 630 },
    { name: "Twitter Post", width: 1200, height: 675 },
    { name: "LinkedIn Post", width: 1200, height: 627 },
    { name: "YouTube Thumbnail", width: 1280, height: 720 },
  ],
  Print: [
    { name: "A4 Portrait", width: 2480, height: 3508 },
    { name: "A4 Landscape", width: 3508, height: 2480 },
    { name: "Letter Portrait", width: 2550, height: 3300 },
    { name: "Letter Landscape", width: 3300, height: 2550 },
    { name: "Business Card", width: 1050, height: 600 },
    { name: "T-Shirt Design", width: 2800, height: 3200 },
  ],
  Presentation: [
    { name: "16:9 HD", width: 1920, height: 1080 },
    { name: "4:3 Standard", width: 1024, height: 768 },
    { name: "Square", width: 1000, height: 1000 },
  ],
};

export const DEFAULT_CANVAS_SIZE: CanvasSize = {
  width: 2800,
  height: 3200,
};

export const DESIGN_DATA_VERSION = "1.0.0";
