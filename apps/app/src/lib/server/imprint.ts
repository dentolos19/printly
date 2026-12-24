import type { ServerFetch } from "#/lib/types";

import { jsonRequest, send, sendForJson } from "./request";

export type Imprint = {
  id: string;
  name: string;
  description?: string;
  data: string;
  productId?: string | null;
  productName?: string | null;
  previewId?: string | null;
  customizationPrice: number;
  createdAt: string;
  updatedAt: string;
};

export type CreateImprintDto = {
  name: string;
  description?: string;
  data: string;
  productId?: string | null;
  previewId?: string | null;
};

export type UpdateImprintDto = {
  name?: string;
  description?: string;
  data?: string;
  productId?: string | null;
  previewId?: string | null;
};

export default function initImprintController(fetch: ServerFetch) {
  return {
    getImprints: (): Promise<Imprint[]> => sendForJson(fetch("/imprint"), "Failed to fetch imprints"),

    getImprint: (id: string): Promise<Imprint> => sendForJson(fetch(`/imprint/${id}`), "Failed to fetch imprint"),

    createImprint: (data: CreateImprintDto): Promise<Imprint> =>
      sendForJson(fetch("/imprint", jsonRequest("POST", data)), "Failed to create imprint"),

    updateImprint: (id: string, data: UpdateImprintDto): Promise<Imprint> =>
      sendForJson(fetch(`/imprint/${id}`, jsonRequest("PUT", data)), "Failed to update imprint"),

    deleteImprint: async (id: string): Promise<void> => {
      await send(fetch(`/imprint/${id}`, { method: "DELETE" }), "Failed to delete imprint");
    },
  };
}
