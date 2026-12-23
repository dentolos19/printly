import { expect, test } from "bun:test";

import { getFramingDistance } from "#/routes/(tools)/imprinter/-utils/camera";
import { toDegrees, toRadians } from "#/routes/(tools)/imprinter/-utils/rotation";

test("rotation is saved in radians and shown in degrees", () => {
  expect(toRadians(180)).toBeCloseTo(Math.PI);
  for (const degrees of [0, 30, 90, 359]) expect(toDegrees(toRadians(degrees))).toBe(degrees);
  expect(toDegrees(-Math.PI / 2)).toBe(270);
  expect(toDegrees(Math.PI * 2)).toBe(0);
});

test("the camera moves back for larger products and narrower views", () => {
  const shirt = { x: 1, y: 1.2, z: 0.4 };
  const near = getFramingDistance(shirt, 45, 1.5);

  // Half of the height has to fit inside half of the field of view
  expect(Math.tan((45 * Math.PI) / 360) * near).toBeGreaterThan(shirt.y / 2);
  expect(getFramingDistance({ x: 2, y: 2.4, z: 0.8 }, 45, 1.5)).toBeGreaterThan(near);
  expect(getFramingDistance(shirt, 45, 0.5)).toBeGreaterThan(near);
});
