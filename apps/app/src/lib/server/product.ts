import type { ServerFetch } from "#/lib/types";

import { jsonRequest, send, sendForJson, toQuery } from "./request";

export enum ProductSize {
  S = 0,
  M = 1,
  L = 2,
}

export const ProductSizeLabels: Record<ProductSize, string> = {
  [ProductSize.S]: "Small",
  [ProductSize.M]: "Medium",
  [ProductSize.L]: "Large",
};

// Common color suggestions for the UI
export const CommonColors = [
  "Black",
  "White",
  "Red",
  "Blue",
  "Green",
  "Navy",
  "Gray",
  "Pink",
  "Purple",
  "Orange",
  "Yellow",
  "Brown",
];

export type InventoryResponse = {
  id: string;
  variantId: string;
  quantity: number;
  reorderLevel: number;
  createdAt: string;
  updatedAt: string;
};

export type ProductVariantResponse = {
  id: string;
  productId: string;
  size: ProductSize;
  color: string;
  imageId: string | null;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
  inventory: InventoryResponse | null;
};

export type ProductResponse = {
  id: string;
  name: string;
  basePrice: number;
  isActive: boolean;
  imageId: string | null;
  imageUrl: string | null;
  modelId: string | null;
  modelUrl: string | null;
  modelPreviewId: string | null;
  modelPreviewUrl: string | null;
  createdAt: string;
  updatedAt: string;
  variants: ProductVariantResponse[];
};

export type CreateProductDto = {
  name: string;
  basePrice: number;
  isActive?: boolean;
};

export type UpdateProductDto = {
  name?: string;
  basePrice?: number;
  isActive?: boolean;
};

export default function initProductController(fetch: ServerFetch) {
  return {
    getProducts: (isActive?: boolean): Promise<ProductResponse[]> =>
      sendForJson(fetch(`/products${toQuery({ isActive })}`), "Failed to fetch products"),

    getProduct: (id: string): Promise<ProductResponse> =>
      sendForJson(fetch(`/products/${id}`), "Failed to fetch product"),

    createProduct: (data: CreateProductDto): Promise<ProductResponse> =>
      sendForJson(fetch("/products", jsonRequest("POST", data)), "Failed to create product"),

    updateProduct: (id: string, data: UpdateProductDto): Promise<ProductResponse> =>
      sendForJson(fetch(`/products/${id}`, jsonRequest("PUT", data)), "Failed to update product"),

    deleteProduct: async (id: string): Promise<void> => {
      await send(fetch(`/products/${id}`, { method: "DELETE" }), "Failed to delete product");
    },

    deactivateProduct: (id: string): Promise<ProductResponse> =>
      sendForJson(fetch(`/products/${id}/deactivate`, { method: "POST" }), "Failed to deactivate product"),

    activateProduct: (id: string): Promise<ProductResponse> =>
      sendForJson(fetch(`/products/${id}/activate`, { method: "POST" }), "Failed to activate product"),

    uploadProductImage: async (id: string, file: File): Promise<ProductResponse> => {
      const formData = new FormData();
      formData.append("file", file);
      return sendForJson(
        fetch(`/products/${id}/image`, { method: "POST", body: formData }),
        "Failed to upload product image",
      );
    },

    deleteProductImage: (id: string): Promise<ProductResponse> =>
      sendForJson(fetch(`/products/${id}/image`, { method: "DELETE" }), "Failed to delete product image"),

    uploadProductModel: async (id: string, file: File, modelPreview?: File): Promise<ProductResponse> => {
      const formData = new FormData();
      formData.append("file", file);
      if (modelPreview) formData.append("modelPreview", modelPreview);
      return sendForJson(
        fetch(`/products/${id}/model`, { method: "POST", body: formData }),
        "Failed to upload product model",
      );
    },

    deleteProductModel: (id: string): Promise<ProductResponse> =>
      sendForJson(fetch(`/products/${id}/model`, { method: "DELETE" }), "Failed to delete product model"),
  };
}
