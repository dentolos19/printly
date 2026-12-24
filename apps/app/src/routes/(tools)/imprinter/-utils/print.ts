import { getAssetUrl } from "#/lib/server/asset";
import type { Design } from "#/lib/server/design";

import type { AppliedDesign, ImageSource, PrintSource, SavedPrint, TextSource } from "../-types";

/** Finds the image that a print shows. Text is drawn in the browser, so its cover is an address already. */
export function getCoverUrl({ designData: { coverId } }: AppliedDesign) {
  if (!coverId) return null;
  return coverId.startsWith("data:") ? coverId : getAssetUrl(coverId);
}

/** Draws text the way the product shows it. */
function drawText({ color, fontFamily, fontSize, text }: TextSource) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext("2d")!;
  context.fillStyle = color;
  context.font = `${fontSize}px ${fontFamily}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, canvas.width / 2, canvas.height / 2);
  return canvas.toDataURL("image/png");
}

function toDesignData(source: ImageSource | TextSource, id: string): AppliedDesign["designData"] {
  return source.type === "text"
    ? { id, name: source.text.slice(0, 30), coverId: drawText(source) }
    : { id, name: source.name, coverId: source.assetId };
}

/** Places a design, an image, or text in the middle of a print area. */
export function createPrint(
  content: Design | ImageSource | TextSource,
  placement: Pick<AppliedDesign, "placementMode" | "printArea" | "zIndex">,
): AppliedDesign {
  const isDesign = !("type" in content);
  const source: PrintSource = isDesign ? { type: "design", designId: content.id } : content;
  const designData = isDesign
    ? content
    : toDesignData(content, content.type === "image" ? content.assetId : `text-${crypto.randomUUID()}`);

  return {
    ...placement,
    id: crypto.randomUUID(),
    name: designData.name,
    designId: designData.id,
    designData,
    transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
    opacity: 1,
    visible: true,
    locked: false,
    source,
  };
}

/** Leaves out what can be loaded or drawn again. */
export function toSavedPrint(print: AppliedDesign): SavedPrint {
  const { coverId, id, name } = print.designData;
  return { ...print, designData: { id, name, coverId: print.source.type === "text" ? undefined : coverId } };
}

/** Prepares a saved print to be shown again. Returns nothing when there is nothing left to show. */
export async function restorePrint(
  saved: SavedPrint,
  getDesign: (id: string) => Promise<Pick<Design, "id" | "name" | "coverId">>,
): Promise<AppliedDesign | null> {
  const { designId } = saved;
  const source = saved.source ?? { type: "design", designId };

  let { designData } = saved;
  if (source.type !== "design") {
    designData = toDesignData(source, designId);
  } else {
    try {
      designData = await getDesign(designId);
    } catch (error) {
      console.error(`Failed to load the design ${designId}:`, error);
      // The design may be deleted, or be an uploaded image that was saved as a design. Its picture is still there.
      if (!designData?.coverId) return null;
    }
  }

  return {
    locked: false,
    name: designData.name,
    placementMode: "zone",
    visible: true,
    zIndex: 0,
    ...saved,
    designData,
    source,
  };
}
