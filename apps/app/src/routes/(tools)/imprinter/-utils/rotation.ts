/** The scene and saved imprints keep rotation in radians. People read and set it in degrees. */
export function toDegrees(radians: number): number {
  const degrees = Math.round((radians * 180) / Math.PI) % 360;
  return degrees < 0 ? degrees + 360 : degrees;
}

export function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}
