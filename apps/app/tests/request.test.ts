import { expect, test } from "bun:test";

import { CopyrightError, send, toQuery } from "#/lib/server/request";

test("query strings hold only the values that are set", () => {
  expect(toQuery({ page: 2, search: "blue mug", status: 0, type: undefined })).toBe("?page=2&search=blue+mug&status=0");
  expect(toQuery({ search: "" })).toBe("");
});

test("a refused image is told apart from other failures", async () => {
  const refuse = (body: object) => send(Response.json(body, { status: 400 }), "Failed");

  await expect(refuse({ isCopyrightViolation: true, message: "Shows a logo." })).rejects.toBeInstanceOf(CopyrightError);
  await expect(refuse({ message: "Too large." })).rejects.toThrow("Too large.");
  await expect(refuse({})).rejects.toThrow("Failed");
});
