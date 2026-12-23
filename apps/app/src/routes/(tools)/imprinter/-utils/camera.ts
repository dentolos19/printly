/** Finds how far the camera must be for a box to fill most of the view, whichever way it is turned. */
export function getFramingDistance(size: { x: number; y: number; z: number }, fieldOfView: number, aspect: number) {
  const halfAngle = (fieldOfView * Math.PI) / 360;
  const width = Math.hypot(size.x, size.z);
  const height = size.y / 2 / Math.tan(halfAngle);
  const breadth = width / 2 / (Math.tan(halfAngle) * aspect);
  return Math.max(height, breadth) * 1.35 + size.z / 2;
}
