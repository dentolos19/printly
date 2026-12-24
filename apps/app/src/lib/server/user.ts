import type { ServerFetch } from "#/lib/types";

import type { AuthResponse } from "./auth";
import { jsonRequest, send, sendForJson } from "./request";

export type UserProfileResponse = {
  id: string;
  email: string;
  displayName: string | null;
  bio: string | null;
  avatarId: string | null;
  location: string | null;
  website: string | null;
  dateOfBirth: string | null;
  role: string;
  hasPassword: boolean;
  isPrivate: boolean;
  followersCount: number;
  followingCount: number;
  createdAt: string;
  updatedAt: string;
};

export type UpdateProfileDto = {
  displayName?: string | null;
  bio?: string | null;
  avatarId?: string | null;
  location?: string | null;
  website?: string | null;
  dateOfBirth?: string | null;
  removeDateOfBirth?: boolean;
  isPrivate?: boolean;
};

export type UpdateEmailDto = {
  newEmail: string;
  password: string;
};

export type UpdatePasswordDto = {
  currentPassword: string;
  newPassword: string;
};

export default function initUserController(fetch: ServerFetch) {
  return {
    getProfile: (): Promise<UserProfileResponse> => sendForJson(fetch("/user/profile"), "Failed to get profile"),

    updateProfile: (body: UpdateProfileDto): Promise<UserProfileResponse> =>
      sendForJson(fetch("/user/profile", jsonRequest("PUT", body)), "Failed to update profile"),

    updateEmail: (body: UpdateEmailDto): Promise<AuthResponse> =>
      sendForJson(fetch("/user/email", jsonRequest("PUT", body)), "Failed to update email"),

    updatePassword: (body: UpdatePasswordDto): Promise<AuthResponse> =>
      sendForJson(fetch("/user/password", jsonRequest("PUT", body)), "Failed to update password"),

    deleteAccount: async (): Promise<void> => {
      await send(fetch("/user/account", { method: "DELETE" }), "Failed to delete account");
    },
  };
}
