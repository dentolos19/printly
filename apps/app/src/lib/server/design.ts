import type { ServerFetch } from "#/lib/types";

import { jsonRequest, send, sendForJson } from "./request";

export type Design = {
  id: string;
  name: string;
  description?: string;
  data: string;
  coverId?: string;
  createdAt: string;
  updatedAt: string;
};

export type CreateDesignDto = {
  name: string;
  description?: string;
  data: string;
  cover?: string;
};

export type UpdateDesignDto = {
  name?: string;
  description?: string;
  data?: string;
  cover?: string;
};

export default function initDesignController(fetch: ServerFetch) {
  return {
    getDesigns: (): Promise<Design[]> => sendForJson(fetch("/design"), "Failed to fetch designs"),

    getDesign: (id: string): Promise<Design> => sendForJson(fetch(`/design/${id}`), "Failed to fetch design"),

    createDesign: (data: CreateDesignDto): Promise<Design> =>
      sendForJson(fetch("/design", jsonRequest("POST", data)), "Failed to create design"),

    updateDesign: (id: string, data: UpdateDesignDto): Promise<Design> =>
      sendForJson(fetch(`/design/${id}`, jsonRequest("PUT", data)), "Failed to update design"),

    deleteDesign: async (id: string): Promise<void> => {
      await send(fetch(`/design/${id}`, { method: "DELETE" }), "Failed to delete design");
    },

    getDesignCover: async (id: string): Promise<Blob> => {
      const response = await send(fetch(`/design/${id}/cover`), "Failed to fetch design cover");
      return response.blob();
    },
  };
}
