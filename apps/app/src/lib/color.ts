/** Fabric shades for the catalog's usual colors, which are softer than the CSS colors of the same name. */
const fabrics: Record<string, string> = {
  black: "#1f1f1f",
  blue: "#2f62a8",
  green: "#3f7a4d",
  navy: "#1f2b4d",
  red: "#b5302f",
  white: "#ffffff",
};

/** Finds a swatch for a variant's color name, or nothing when the name is not a color that CSS knows. */
export function getSwatch(name: string): string | undefined {
  const key = name.toLowerCase().replace(/[^a-z]/g, "");
  if (fabrics[key]) return fabrics[key];
  return typeof CSS !== "undefined" && CSS.supports("color", key) ? key : undefined;
}
