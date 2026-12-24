import type { PrintAreaConfig } from "../-types";

const DEFAULT_PRINT_AREAS: PrintAreaConfig[] = [
  { id: "front", name: "Front", rayDirection: [0, 0, 1] },
  { id: "back", name: "Back", rayDirection: [0, 0, -1] },
];

const APPAREL_PRINT_AREAS: PrintAreaConfig[] = [
  ...DEFAULT_PRINT_AREAS,
  { id: "left-sleeve", name: "Left Sleeve", rayDirection: [-1, 0, 0] },
  { id: "right-sleeve", name: "Right Sleeve", rayDirection: [1, 0, 0] },
];

const COLOR_CODES: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ef4444",
  blue: "#3b82f6",
  green: "#22c55e",
  navy: "#1e3a5a",
  gray: "#6b7280",
  grey: "#6b7280",
  pink: "#ec4899",
  purple: "#8b5cf6",
  orange: "#f97316",
  yellow: "#eab308",
  brown: "#78350f",
};

/** Guesses the print areas of a product that has none set up yet. */
export function guessPrintAreas(productName = "") {
  return /shirt|hoodie|jacket|sweater/i.test(productName) ? APPAREL_PRINT_AREAS : DEFAULT_PRINT_AREAS;
}

export function toColorCode(colorName: string) {
  return COLOR_CODES[colorName.toLowerCase()] ?? "#ffffff";
}
