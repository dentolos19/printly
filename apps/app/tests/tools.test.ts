import { expect, test } from "bun:test";

import { toShortcut } from "#/hooks/use-shortcuts";
import { textSearch } from "#/lib/search";
import type { AppliedDesign, SavedPrint } from "#/routes/(tools)/imprinter/-types";
import { createPrint, getCoverUrl, restorePrint, toSavedPrint } from "#/routes/(tools)/imprinter/-utils/print";

const placement = { placementMode: "zone", printArea: "front", zIndex: 0 } as const;
const design = { id: "design", name: "Lighthouse", data: "{}", coverId: "cover", createdAt: "", updatedAt: "" };

test("key presses are named by what they type, on a Mac too", () => {
  const press = { altKey: false, code: "", ctrlKey: false, key: "", metaKey: false, shiftKey: false };

  expect(toShortcut({ ...press, altKey: true, code: "KeyV", key: "√" })).toBe("Alt+V");
  expect(toShortcut({ ...press, metaKey: true, key: "Z", shiftKey: true })).toBe("Mod+Shift+Z");
  expect(toShortcut({ ...press, ctrlKey: true, key: "s" })).toBe("Mod+S");
  expect(toShortcut({ ...press, key: "ArrowUp", shiftKey: true })).toBe("ArrowUp");
  expect(toShortcut({ ...press, key: "1" })).toBe("1");
});

test("a link keeps only the parameters a page knows", () => {
  expect(textSearch("design", "product")({ design: "a", product: 1, other: "b" })).toEqual({ design: "a" });
});

test("a placed design is saved without its contents and restored with them", async () => {
  const print = createPrint(design, placement);
  const saved = toSavedPrint(print);

  expect(saved.designData).toEqual({ id: "design", name: "Lighthouse", coverId: "cover" });
  expect(await restorePrint(saved, async () => design)).toEqual(print);
  expect(getCoverUrl(print)).toBe("/assets/cover/view");
});

test("an imprint from before layers still shows its designs", async () => {
  const { designData, designId, id, opacity, printArea, transform } = createPrint(design, placement);
  const old: SavedPrint = { designData, designId, id, opacity, printArea, transform };

  const restored = (await restorePrint(old, async () => design)) as AppliedDesign;
  expect(restored).toMatchObject({ locked: false, name: "Lighthouse", visible: true });
  expect(restored.source).toEqual({ type: "design", designId: "design" });
});

test("a print outlives its deleted design while its picture is there", async () => {
  const fail = () => Promise.reject(new Error("Not found"));
  const saved = toSavedPrint(createPrint(design, placement));

  expect(await restorePrint(saved, fail)).toMatchObject({ designData: { coverId: "cover" } });
  expect(await restorePrint({ ...saved, designData: { id: "design", name: "Lighthouse" } }, fail)).toBeNull();
});
