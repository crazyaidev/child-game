import * as THREE from "three";
import type { Triple } from "../types";

interface Lamp {
  colour: string;
  strength: number;
  from: Triple;
}

/** The light of a place. */
export interface PlaceLight {
  /** What is behind everything, and what everything fades into. */
  sky: string;
  haze: string;
  /** How far behind the fighters the haze begins, and where nothing is left, in metres. */
  hazeFrom: number;
  hazeTo: number;
  /** The one light that throws shadows. */
  sun: Lamp;
  /** Softens the shadows from the front, and draws an edge of light from behind. */
  fill: Lamp;
  rim: Lamp;
  /** What surrounds the fighters, from above, all around and below. It shines on them too. */
  around: { above: string; level: string; below: string; strength: number };
  exposure: number;
}

/** Somewhere to fight. The middle of the platform is at 0, and its top at a height of 0. */
export interface Place {
  readonly group: THREE.Group;
  readonly light: PlaceLight;
  /** For people who can't see it. */
  readonly says: string;
  /** What the dust on the ground looks like. */
  readonly dust: string;
  /**
   * Before every picture.
   *
   * @param wind 0 is a breeze. After a hard hit it goes up to 1, and dies down again.
   */
  move(clock: number, wind: number, seconds: number): void;
}

/** A picture far away, bent round the place so its ends never show. */
export function horizon(
  picture: THREE.Texture,
  radius: number,
  high: number,
  low: number,
  arc = 2.6,
) {
  const shape = new THREE.CylinderGeometry(
    radius,
    radius,
    high - low,
    48,
    1,
    true,
    Math.PI - arc / 2,
    arc,
  );
  const material = new THREE.MeshBasicMaterial({
    map: picture,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  picture.wrapS = THREE.RepeatWrapping;
  // seen from inside, it would be the wrong way round
  picture.repeat.x = -1;
  const mesh = new THREE.Mesh(shape, material);
  mesh.position.y = (high + low) / 2;
  mesh.renderOrder = -2;
  return mesh;
}
