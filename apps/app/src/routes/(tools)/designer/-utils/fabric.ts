import { type Canvas, FabricObject } from "fabric";

declare module "fabric" {
  interface FabricObject {
    id?: string;
    name?: string;
  }

  interface SerializedObjectProps {
    id?: string;
    name?: string;
  }
}

// Saved with every object, so layer names and locks survive a reload and undo
FabricObject.customProperties = ["id", "name", "selectable", "evented"];

// Fabric 7 positions objects by their center, but this designer calculates with the top left corner
FabricObject.ownDefaults.originX = "left";
FabricObject.ownDefaults.originY = "top";

export function anchorTopLeft(object: FabricObject) {
  const corner = object.getPositionByOrigin("left", "top");
  object.set({ originX: "left", originY: "top" });
  object.setPositionByOrigin(corner, "left", "top");
  object.setCoords();
}

export async function restoreCanvas(canvas: Canvas, data: Parameters<Canvas["loadFromJSON"]>[0]) {
  await canvas.loadFromJSON(data);
  for (const object of canvas.getObjects()) {
    anchorTopLeft(object);
  }
  canvas.renderAll();
}
