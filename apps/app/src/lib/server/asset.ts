import type { ServerFetch } from "#/lib/types";

import { send, sendForJson } from "./request";

export type Asset = {
  id: string;
  name: string;
  description?: string;
  type: string;
  hash: string;
  size: number;
  isGenerated: boolean;
  createdAt: string;
  updatedAt: string;
};

export default function initAssetController(fetch: ServerFetch) {
  return {
    getAssets: (): Promise<Asset[]> => sendForJson(fetch("/asset"), "Failed to fetch assets"),

    uploadAsset: async (file: File, description?: string, category?: string): Promise<Asset> => {
      const formData = new FormData();
      formData.append("file", file);
      if (description) formData.append("description", description);
      if (category) formData.append("category", category);
      return sendForJson(fetch("/asset", { method: "POST", body: formData }), "Failed to upload asset");
    },

    deleteAsset: async (id: string): Promise<void> => {
      await send(fetch(`/asset/${id}`, { method: "DELETE" }), "Failed to delete asset");
    },
  };
}

/** Links to an asset. Anyone who knows its ID can open it, so images and models can load without a token. */
export const getAssetUrl = (id: string) => `/assets/${id}/view`;
