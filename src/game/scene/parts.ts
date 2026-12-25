import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Triple } from "../types";

/* Small building blocks. Everything that isn’t a fighter is put together from these. */

export const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = vec(0, 1, 0);

/* ---------------- materials ---------------- */

export const matte = (
  color: THREE.ColorRepresentation,
  options?: THREE.MeshStandardMaterialParameters,
) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...options });

export const enamel = (
  color: THREE.ColorRepresentation,
  options?: THREE.MeshPhysicalMaterialParameters,
) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.36,
    clearcoat: 0.8,
    clearcoatRoughness: 0.2,
    ...options,
  });

/** The materials that turn up on several things. */
export const MATERIAL = {
  steel: matte("#c9d0da", { roughness: 0.34, metalness: 0.8 }),
  brass: matte("#d8a03c", { roughness: 0.3, metalness: 0.85 }),
  rubber: matte("#2b3247", { roughness: 0.75 }),
  cream: enamel("#ffeccc"),
  honey: enamel("#f0a030"),
  coral: enamel("#e4523f"),
  wood: matte("#c98f52", { roughness: 0.65 }),
};

export function doubleSided<T extends THREE.Material>(material: T): T {
  material.side = THREE.DoubleSide;
  return material;
}

/* ---------------- shapes ---------------- */

export const ball = new THREE.SphereGeometry(1, 28, 20);
/** A round bar, one unit long, standing on its origin. */
export const stick = new THREE.CylinderGeometry(1, 1, 1, 20).translate(0, 0.5, 0);
export const roundedBox = (width: number, height: number, depth: number, radius: number) =>
  new RoundedBoxGeometry(width, height, depth, 4, radius);
export const hoop = (radius: number, thickness: number) =>
  new THREE.TorusGeometry(radius, thickness, 10, 32);

/** Adds a shape to a group, with its place, size and turn in one line. */
export function put(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
  position?: Triple | null,
  scale?: number | Triple,
  rotation?: Triple,
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  if (position) mesh.position.set(...position);
  if (typeof scale === "number") mesh.scale.setScalar(scale);
  else if (scale) mesh.scale.set(...scale);
  if (rotation) mesh.rotation.set(...rotation);
  parent.add(mesh);
  return mesh;
}

const along = vec();
/** Stretches a `stick` from one point to another. */
export function span(mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3, radius: number) {
  mesh.position.copy(from);
  along.subVectors(to, from);
  const length = along.length();
  mesh.scale.set(radius, Math.max(length, 0.001), radius);
  mesh.quaternion.setFromUnitVectors(UP, along.divideScalar(length || 1));
}

/* ---------------- pictures ---------------- */

export type Draw = (g: CanvasRenderingContext2D, width: number, height: number) => void;

/** Draws a texture on a canvas, so the game needs no picture files for the room. */
export function paint(
  width: number,
  height: number,
  draw: Draw,
  repeat?: readonly [number, number],
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(...repeat);
  }
  return texture;
}

/** Traces a star, point up. `inner` is the size of the notches, as a share of the points. */
export function starPath(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  inner = 0.45,
) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 ? radius * inner : radius;
    g[i ? "lineTo" : "moveTo"](x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  g.closePath();
}

/** Gives back everything that a part of the scene holds on the graphics card. */
export function throwAway(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Sprite)) return;
    object.geometry.dispose();
    if (object instanceof THREE.InstancedMesh) object.dispose();
    for (const material of [object.material].flat()) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
}
