import type { ServerFetch } from "#/lib/types";

import { sendForJson } from "./request";

export type AiSalesAnalysisResponse = {
  analysis: string;
  generatedAt: string;
};

export default function initAnalysisController(fetch: ServerFetch) {
  return {
    getAiSalesAnalysis: (): Promise<AiSalesAnalysisResponse> =>
      sendForJson(fetch("/analysis/sales"), "Failed to generate AI analysis"),
  };
}
