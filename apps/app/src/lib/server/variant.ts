import type { ServerFetch } from "#/lib/types";

import type { InventoryResponse, ProductSize } from "./product";
import { jsonRequest, send, sendForJson } from "./request";

export type ProductVariantWithProductResponse = {
  id: string;
  productId: string;
  productName: string;
  size: ProductSize;
  color: string;
  imageId: string | null;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
  inventory: InventoryResponse | null;
};

export type CreateProductVariantDto = {
  productId: string;
  size: ProductSize;
  color: string;
};

export type UpdateProductVariantDto = {
  size?: ProductSize;
  color?: string;
};

export default function initVariantController(fetch: ServerFetch) {
  return {
    getVariants: (): Promise<ProductVariantWithProductResponse[]> =>
      sendForJson(fetch("/variants"), "Failed to fetch variants"),

    createVariant: (data: CreateProductVariantDto): Promise<ProductVariantWithProductResponse> =>
      sendForJson(fetch("/variants", jsonRequest("POST", data)), "Failed to create variant"),

    updateVariant: (id: string, data: UpdateProductVariantDto): Promise<ProductVariantWithProductResponse> =>
      sendForJson(fetch(`/variants/${id}`, jsonRequest("PUT", data)), "Failed to update variant"),

    deleteVariant: async (id: string): Promise<void> => {
      await send(fetch(`/variants/${id}`, { method: "DELETE" }), "Failed to delete variant");
    },

    uploadVariantImage: async (id: string, file: File): Promise<ProductVariantWithProductResponse> => {
      const formData = new FormData();
      formData.append("file", file);
      return sendForJson(fetch(`/variants/${id}/image`, { method: "POST", body: formData }), "Failed to upload image");
    },

    removeVariantImage: (id: string): Promise<ProductVariantWithProductResponse> =>
      sendForJson(fetch(`/variants/${id}/image`, { method: "DELETE" }), "Failed to remove image"),
  };
}
