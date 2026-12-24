import { expect, test } from "bun:test";

import * as THREE from "three";

import { getFramingDistance } from "#/routes/(tools)/imprinter/-utils/camera";
import { findPlacement } from "#/routes/(tools)/imprinter/-utils/placement";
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

test("a click places a print in the area that faces the same way, wherever it lands", () => {
  const center = new THREE.Vector3(0, 1, 0);
  const surfaces = [
    { id: "front", rayDirection: [0, 0, 1] as [number, number, number], center },
    { id: "back", rayDirection: [0, 0, -1] as [number, number, number], center },
  ];

  const front = findPlacement(new THREE.Vector3(0.2, 1.3, 0.4), new THREE.Vector3(0.1, 0, 0.99).normalize(), surfaces);
  expect(front?.printArea).toBe("front");
  // The depth is left out, because prints are projected onto the surface
  for (const [index, value] of [0.2, 0.3, 0].entries()) expect(front?.position[index]).toBeCloseTo(value);

  expect(findPlacement(new THREE.Vector3(0, 1, -0.4), new THREE.Vector3(0, 0, -1), surfaces)?.printArea).toBe("back");
  expect(findPlacement(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, 1, 0), surfaces)).toBeNull();
});
