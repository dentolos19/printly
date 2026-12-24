import { describe, expect, it } from "bun:test";

import initCommunityController, { updateFollowState, type UserSearchResponse } from "../src/lib/server/community";

const user: UserSearchResponse = {
  id: "user-1",
  userName: "Example",
  followerCount: 2,
  isFollowedByMe: false,
  isPrivate: false,
  hasPendingRequest: false,
};

describe("community follows", () => {
  it("marks public follows as following and private follows as pending", () => {
    expect(updateFollowState(user, false, false)).toMatchObject({
      isFollowedByMe: true,
      hasPendingRequest: false,
    });
    expect(updateFollowState({ ...user, isPrivate: true }, false, false)).toMatchObject({
      isFollowedByMe: false,
      hasPendingRequest: true,
    });
  });

  it("clears followed and pending states when unfollowing or cancelling", () => {
    expect(updateFollowState({ ...user, isFollowedByMe: true }, true, false)).toMatchObject({
      isFollowedByMe: false,
      hasPendingRequest: false,
    });
    expect(updateFollowState({ ...user, isPrivate: true, hasPendingRequest: true }, false, true)).toMatchObject({
      isFollowedByMe: false,
      hasPendingRequest: false,
    });
  });

  it("sends the suggested-user limit expected by the API", async () => {
    const api = initCommunityController(async (endpoint) => {
      expect(endpoint).toBe("/community/users/suggested?limit=3");
      return Response.json([user]);
    });

    expect(await api.getSuggestedUsers(3)).toEqual([user]);
  });

  it("passes on the server's reason, whether it is text or JSON", async () => {
    const report = (response: Response) =>
      initCommunityController(async () => response).createReport({
        reason: 0,
        reportType: 2,
        reportedUserId: "user-1",
      });
    const text = new Response("You have already reported this content", {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
      status: 400,
    });

    await expect(report(text)).rejects.toThrow("You have already reported this content");
    await expect(report(Response.json({ message: "Slow down" }, { status: 429 }))).rejects.toThrow("Slow down");
    await expect(report(new Response("<html>", { status: 502 }))).rejects.toThrow("Failed to create report");
  });
});
