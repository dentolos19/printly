import type { ServerFetch } from "#/lib/types";

import { jsonRequest, send, sendForJson } from "./request";

export type PrintAreaResponse = {
  id: string;
  productId: string;
  areaId: string;
  name: string;
  meshName: string | null;
  rayDirection: [number, number, number];
  displayOrder: number;
  isAutoDetected: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CreatePrintAreaDto = {
  productId: string;
  areaId: string;
  name: string;
  meshName?: string | null;
  rayDirection?: [number, number, number];
  displayOrder?: number;
};

export type UpdatePrintAreaDto = {
  areaId?: string;
  name?: string;
  meshName?: string | null;
  rayDirection?: [number, number, number];
  displayOrder?: number;
};

export type CreatePrintAreaItemDto = {
  areaId: string;
  name: string;
  meshName?: string | null;
  rayDirection?: [number, number, number];
  displayOrder?: number;
  isAutoDetected?: boolean;
};

export type BulkCreatePrintAreasDto = {
  productId: string;
  printAreas: CreatePrintAreaItemDto[];
};

export default function initPrintAreaController(fetch: ServerFetch) {
  return {
    getByProduct: async (productId: string): Promise<PrintAreaResponse[]> => {
      const response = await fetch(`/print-areas/product/${productId}`);

      // A product that was deleted has no print areas
      if (response.status === 404) return [];
      return sendForJson(response, "Failed to fetch print areas");
    },

    createPrintArea: (dto: CreatePrintAreaDto): Promise<PrintAreaResponse> =>
      sendForJson(fetch("/print-areas", jsonRequest("POST", dto)), "Failed to create print area"),

    bulkCreatePrintAreas: (dto: BulkCreatePrintAreasDto): Promise<PrintAreaResponse[]> =>
      sendForJson(fetch("/print-areas/bulk", jsonRequest("POST", dto)), "Failed to create print areas"),

    updatePrintArea: (id: string, dto: UpdatePrintAreaDto): Promise<PrintAreaResponse> =>
      sendForJson(fetch(`/print-areas/${id}`, jsonRequest("PUT", dto)), "Failed to update print area"),

    deletePrintArea: async (id: string): Promise<void> => {
      await send(fetch(`/print-areas/${id}`, { method: "DELETE" }), "Failed to delete print area");
    },
  };
}
