import type { ServerFetch } from "#/lib/types";

import { sendForJson } from "./request";

export type AuthResponse = {
  accessToken: string;
  refreshToken: string;
};

export type ToggleRoleResponse = {
  role: string;
};

export default function initAuthController(fetch: ServerFetch) {
  return {
    toggleRole: (): Promise<ToggleRoleResponse> =>
      sendForJson(fetch("/auth/toggle-role", { method: "POST" }), "Failed to toggle role"),
  };
}
