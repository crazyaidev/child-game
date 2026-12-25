import * as THREE from "three";
import { clamp } from "../math";
import type { Triple } from "../types";
import { ball, hoop, put, span, stick, vec } from "../scene/parts";

/** Reaches from one point towards another, moves the second to where the limb really ends, and returns the direction there. */
export type Limb = (from: THREE.Vector3, to: THREE.Vector3) => THREE.Vector3;

const reach = vec();
const side = vec();
const joint = vec();
const direction = vec();
const FORWARD = vec(0, 0, 1);
const turn = new THREE.Quaternion();

/** Two bars and a joint that bends towards `pole`. */
export function hoseLimb(
  parent: THREE.Object3D,
  upperRadius: number,
  lowerRadius: number,
  material: THREE.Material,
  length: number,
  pole: Triple,
): Limb {
  const upper = put(parent, stick, material);
  const lower = put(parent, stick, material);
  const elbow = put(parent, ball, material, null, Math.max(upperRadius, lowerRadius) * 1.12);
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

/** A spring: a row of rings that spreads out between two points. */
export function coilLimb(
  parent: THREE.Object3D,
  count: number,
  radius: number,
  thickness: number,
  material: THREE.Material,
): Limb {
  const ring = hoop(radius, thickness);
  const rings = Array.from({ length: count }, () => put(parent, ring, material));
  return (from, to) => {
    direction.subVectors(to, from);
    const length = direction.length();
    direction.divideScalar(length || 1);
    turn.setFromUnitVectors(FORWARD, direction);
    rings.forEach((mesh, i) => {
      mesh.position.copy(from).addScaledVector(direction, (length * (i + 0.5)) / count);
      mesh.quaternion.copy(turn);
      mesh.rotateX(i % 2 ? 0.16 : -0.16);
    });
    return direction;
  };
}
