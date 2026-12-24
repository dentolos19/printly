import * as THREE from "three";

/** How squarely a surface must face a print area to belong to it: 1 faces it fully, and 0 is side-on. */
const MINIMUM_FACING = 0.25;

type Surface = {
  id: string;
  /** Points away from the product. */
  rayDirection: [number, number, number];
  /** The middle of the mesh that the area prints on. */
  center: THREE.Vector3;
};

/**
 * Finds the print area that a point on the product belongs to, and how far the point is from the middle of that area.
 * Returns nothing when no area faces the same way as the point's surface.
 */
export function findPlacement(point: THREE.Vector3, normal: THREE.Vector3, surfaces: Surface[]) {
  let best: { surface: Surface; direction: THREE.Vector3; facing: number } | null = null;
  for (const surface of surfaces) {
    const direction = new THREE.Vector3(...surface.rayDirection).normalize();
    const facing = direction.dot(normal);
    if (facing >= MINIMUM_FACING && facing > (best?.facing ?? 0)) best = { surface, direction, facing };
  }
  if (!best) return null;

  // Prints are projected along the area's direction, so only the offset across it counts
  const offset = point.clone().sub(best.surface.center);
  const position = offset.addScaledVector(best.direction, -offset.dot(best.direction));
  return { printArea: best.surface.id, position: position.toArray() };
}
