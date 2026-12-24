import type { ServerFetch } from "#/lib/types";

import type { ProductSize } from "./product";
import { jsonRequest, sendForJson } from "./request";

export type InventoryWithVariantResponse = {
  id: string;
  variantId: string;
  productId: string;
  productName: string;
  size: ProductSize;
  color: string;
  quantity: number;
  reorderLevel: number;
  createdAt: string;
  updatedAt: string;
};

export type CreateInventoryDto = {
  variantId: string;
  quantity: number;
  reorderLevel: number;
};

export type UpdateInventoryDto = {
  quantity?: number;
  reorderLevel?: number;
};

export type AdjustInventoryDto = {
  adjustment: number;
};

export type TotalStockResponse = {
  totalStock: number;
  totalVariants: number;
  lowStockCount: number;
  outOfStockCount: number;
};

export default function initInventoryController(fetch: ServerFetch) {
  return {
    getAllInventory: (): Promise<InventoryWithVariantResponse[]> =>
      sendForJson(fetch("/inventory"), "Failed to fetch inventory"),

    createInventory: (data: CreateInventoryDto): Promise<InventoryWithVariantResponse> =>
      sendForJson(fetch("/inventory", jsonRequest("POST", data)), "Failed to create inventory"),

    updateInventoryByVariant: (variantId: string, data: UpdateInventoryDto): Promise<InventoryWithVariantResponse> =>
      sendForJson(fetch(`/inventory/variant/${variantId}`, jsonRequest("PUT", data)), "Failed to update inventory"),

    adjustInventory: (variantId: string, data: AdjustInventoryDto): Promise<InventoryWithVariantResponse> =>
      sendForJson(
        fetch(`/inventory/variant/${variantId}/adjust`, jsonRequest("POST", data)),
        "Failed to adjust inventory",
      ),

    getTotalStock: (): Promise<TotalStockResponse> =>
      sendForJson(fetch("/inventory/total"), "Failed to fetch total stock"),
  };
}
