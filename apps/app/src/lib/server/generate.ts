import type { ServerFetch } from "#/lib/types";

import { send, sendForJson, toQuery } from "./request";

export type GeneratedImageData = {
  id: string;
  prompt: string;
  style?: string;
  type: string;
  createdAt: string;
};

export type GenerateImageResult = {
  assetId: string;
  promptRewritten?: boolean;
  rewrittenPrompt?: string;
  rewriteExplanation?: string;
};

export default function initGenerateController(fetch: ServerFetch) {
  return {
    generateImage: async (prompt: string, style?: string): Promise<GenerateImageResult> => {
      const response = await send(fetch(`/generate/image${toQuery({ prompt, style })}`), "Failed to generate image");
      const assetId = response.headers.get("X-Asset-Id") || "";
      const promptRewritten = response.headers.get("X-Prompt-Rewritten") === "true";
      const rewrittenPrompt = decodeURIComponent(response.headers.get("X-Rewritten-Prompt") ?? "") || undefined;
      const rewriteExplanation = decodeURIComponent(response.headers.get("X-Rewrite-Explanation") ?? "") || undefined;

      return { assetId, promptRewritten, rewrittenPrompt, rewriteExplanation };
    },

    generateText: async (prompt: string): Promise<string> => {
      const response = await send(fetch(`/generate/text${toQuery({ prompt })}`), "The draft could not be written.");
      return response.text();
    },

    getGeneratedImages: (): Promise<GeneratedImageData[]> =>
      sendForJson(fetch("/generate/images"), "Failed to fetch generated images"),
  };
}
