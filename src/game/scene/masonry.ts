import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Triple } from "../types";

const place = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const angles = new THREE.Euler();

export interface Placed {
  at?: Triple;
  size?: number | Triple;
  turned?: Triple;
  /** Metres that a picture covers on this piece. Without it the shape keeps its own mapping. */
  picture?: number;
}

/**
 * Builds a place out of many simple pieces, and hands the graphics card only one mesh for each material. That is what
 * makes a temple with a few hundred stones as cheap as a handful of boxes.
 */
export class Masonry {
  private readonly pieces = new Map<THREE.Material, THREE.BufferGeometry[]>();

  add(shape: THREE.BufferGeometry, material: THREE.Material, placed: Placed = {}) {
    const { at = [0, 0, 0], size = 1, turned = [0, 0, 0], picture } = placed;
    const scale = typeof size === "number" ? ([size, size, size] as const) : size;
    place.compose(
      new THREE.Vector3(...at),
      turn.setFromEuler(angles.set(...turned)),
      new THREE.Vector3(...scale),
    );
    const piece = (shape.index ? shape.toNonIndexed() : shape.clone()).applyMatrix4(place);
    for (const name of Object.keys(piece.attributes)) {
      if (!["position", "normal", "uv"].includes(name)) piece.deleteAttribute(name);
    }
    if (picture) wrap(piece, picture);
    const same = this.pieces.get(material);
    if (same) same.push(piece);
    else this.pieces.set(material, [piece]);
    return this;
  }

  box(material: THREE.Material, size: Triple, at: Triple, more: Omit<Placed, "size" | "at"> = {}) {
    return this.add(new THREE.BoxGeometry(...size), material, { picture: 1, ...more, at });
  }

  /** Everything so far, as one group. */
  build({ casts = false, receives = true } = {}) {
    const group = new THREE.Group();
    for (const [material, pieces] of this.pieces) {
      const mesh = new THREE.Mesh(mergeGeometries(pieces), material);
      mesh.castShadow = casts;
      mesh.receiveShadow = receives;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    this.pieces.clear();
    return group;
  }
}

/** Lays a picture over a shape from the side that each face looks to, so stones and planks have the same size everywhere. */
function wrap(shape: THREE.BufferGeometry, metres: number) {
  const { position, normal, uv } = shape.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = Math.abs(normal.getX(i));
    const y = Math.abs(normal.getY(i));
    const z = Math.abs(normal.getZ(i));
    const [u, v] =
      y >= x && y >= z
        ? [position.getX(i), -position.getZ(i)]
        : x > z
          ? [position.getZ(i), position.getY(i)]
          : [position.getX(i), position.getY(i)];
    uv.setXY(i, u / metres, v / metres);
  }
}

/** The same shape many times over, each with its own place and colour. */
export function repeat(
  shape: THREE.BufferGeometry,
  material: THREE.Material,
  places: readonly (Omit<Placed, "picture"> & { tint?: THREE.ColorRepresentation })[],
) {
  const mesh = new THREE.InstancedMesh(shape, material, places.length);
  const colour = new THREE.Color();
  places.forEach(({ at = [0, 0, 0], size = 1, turned = [0, 0, 0], tint }, i) => {
    const scale = typeof size === "number" ? ([size, size, size] as const) : size;
    place.compose(
      new THREE.Vector3(...at),
      turn.setFromEuler(angles.set(...turned)),
      new THREE.Vector3(...scale),
    );
    mesh.setMatrixAt(i, place);
    if (tint !== undefined) mesh.setColorAt(i, colour.set(tint));
  });
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}
