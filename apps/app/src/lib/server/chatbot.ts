import type { ServerFetch } from "#/lib/types";

import { jsonRequest, sendForJson } from "./request";

export type ChatbotModel = {
  id: string;
  displayName: string;
  description: string;
  isDefault: boolean;
};

export type ChatbotAction = {
  type: string;
  conversationId?: string;
  subject?: string;
};

export type ChatbotMessage = {
  role: "user" | "assistant";
  content: string;
};

export default function initChatbotController(fetch: ServerFetch) {
  return {
    getHistory: (): Promise<{ messages: (ChatbotMessage & { timestamp: string })[] }> =>
      sendForJson(fetch("/chatbot/history?limit=50"), "Failed to load the chat history"),

    getModels: (): Promise<{ models: ChatbotModel[] }> =>
      sendForJson(fetch("/chatbot/models"), "Failed to load the models"),

    sendMessage: (data: {
      message: string;
      history: ChatbotMessage[];
      model: string;
    }): Promise<{ message: string; actions?: ChatbotAction[] }> =>
      sendForJson(
        fetch("/chatbot/message", jsonRequest("POST", data)),
        "The assistant could not answer. Try again in a moment.",
      ),
  };
}
