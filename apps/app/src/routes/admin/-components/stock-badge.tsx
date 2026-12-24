import { Badge } from "#/components/ui/badge";

export type StockLevel = "in" | "low" | "out";

export function getStockLevel(quantity: number, reorderLevel: number): StockLevel {
  if (quantity <= 0) return "out";
  return quantity <= reorderLevel ? "low" : "in";
}

const levels: Record<StockLevel, { className: string; label: string }> = {
  in: { className: "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300", label: "In Stock" },
  low: { className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300", label: "Low Stock" },
  out: { className: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300", label: "Out of Stock" },
};

export function StockBadge({ level }: { level: StockLevel }) {
  return <Badge className={levels[level].className}>{levels[level].label}</Badge>;
}
