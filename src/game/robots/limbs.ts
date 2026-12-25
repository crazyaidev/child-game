import * as THREE from "three";
import { clamp } from "../math";
import type { Triple } from "../types";
import { ball, put, span, stick, vec } from "../scene/parts";

/** Reaches from one point towards another, moves the second to where the limb really ends, and returns the direction there. */
export type Limb = (from: THREE.Vector3, to: THREE.Vector3) => THREE.Vector3;

const reach = vec();
const side = vec();
const joint = vec();
const direction = vec();
const UP = vec(0, 1, 0);
const turn = new THREE.Quaternion();

/** A turned piece of wood: thick in the middle, and narrow where it is pegged to the next. */
const turned = new THREE.LatheGeometry(
  [
    [0, 0],
    [0.62, 0],
    [0.7, 0.05],
    [0.98, 0.16],
    [1, 0.42],
    [0.86, 0.8],
    [0.66, 0.95],
    [0.6, 1],
    [0, 1],
  ].map(([r, h]) => new THREE.Vector2(r, h)),
  18,
);

/** Two bars and a joint that bends towards `pole`. */
export function jointedLimb(
  parent: THREE.Object3D,
  upperRadius: number,
  lowerRadius: number,
  wood: THREE.Material,
  pegs: THREE.Material,
  length: number,
  pole: Triple,
): Limb {
  const upper = put(parent, turned, wood);
  const lower = put(parent, turned, wood);
  const elbow = put(parent, ball, pegs, null, Math.max(upperRadius, lowerRadius) * 0.94);
  const bendTowards = vec(...pole);
  return (from, to) => {
    reach.subVectors(to, from);
    const distance = clamp(reach.length(), 0.02, length * 2 * 0.998);
    reach.normalize();
    const along = distance / 2;
    const out = Math.sqrt(Math.max(0, length * length - along * along));
    side.copy(bendTowards).addScaledVector(reach, -bendTowards.dot(reach)).normalize();
    joint.copy(from).addScaledVector(reach, along).addScaledVector(side, out);
    to.copy(from).addScaledVector(reach, distance);
    span(upper, from, joint, upperRadius);
    span(lower, joint, to, lowerRadius);
    elbow.position.copy(joint);
    return direction.subVectors(to, joint).normalize();
  };
}

/** Pieces of wood on a rope. The further he reaches, the more of the rope shows between them. */
export function strungLimb(
  parent: THREE.Object3D,
  count: number,
  radius: number,
  wood: THREE.Material,
  rope: THREE.Material,
): Limb {
  const cord = put(parent, stick, rope);
  const long = 0.034;
  const pieces = Array.from({ length: count }, () =>
    put(parent, turned, wood, null, [radius, long, radius]),
  );
  return (from, to) => {
    direction.subVectors(to, from);
    const length = direction.length();
    direction.divideScalar(length || 1);
    turn.setFromUnitVectors(UP, direction);
    span(cord, from, to, radius * 0.34);
    pieces.forEach((piece, i) => {
      const at = (length * (i + 0.5)) / count - long / 2;
      piece.position.copy(from).addScaledVector(direction, at);
      piece.quaternion.copy(turn);
    });
    return direction;
  };
}
