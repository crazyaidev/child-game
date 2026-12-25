import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp, lerp, PI } from "../math";
import { put, UP, vec } from "../scene/parts";
import type { OutfitId } from "../types";
import { flatShape } from "./head-shape";
import { materialOf, type Tailor } from "./tailor";

const TURNS = 60;
const HEIGHTS = 52;
const LOWEST = 0.24;
const HIGHEST = 0.64;

/** Where his left arm leaves the shoulder, and which way it goes, on the standing model. */
const SHOULDER = vec(0.0801, 0.5621, -0.0118);
const ARM = vec(0.7517, -0.6585, 0.0408);

/** Measures the grown-up's shirt, jeans and arms, so belts, collars and sleeves fit over them. */
export class ClothesFit {
  /** How far forward the middle of his body is. */
  static readonly MIDDLE = -0.012;

  /** How far out his clothes are, by turn (0 is the front) and height. */
  private readonly radius = Array.from({ length: TURNS }, () => new Float32Array(HEIGHTS));

  constructor(private readonly t: Tailor) {
    this.measure();
    this.fillGaps();
  }

  private measure() {
    for (const mesh of this.t.meshes) {
      if (!["Shirt", "Jeans"].includes(materialOf(mesh).name)) continue;
      const p = mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        const z = p.getZ(i) - ClothesFit.MIDDLE;
        if (y < LOWEST || y > HIGHEST || Math.abs(x) > 0.079) continue;
        const turn = wrap((Math.atan2(x, z) / (2 * PI)) * TURNS);
        const height = ((y - LOWEST) / (HIGHEST - LOWEST)) * (HEIGHTS - 1);
        const r = Math.hypot(x, z);
        for (const a of [Math.floor(turn), Math.ceil(turn) % TURNS]) {
          for (const b of [Math.floor(height), Math.ceil(height)]) {
            this.radius[a][b] = Math.max(this.radius[a][b], r);
          }
        }
      }
    }
  }

  private fillGaps() {
    const { radius } = this;
    for (let pass = 0; pass < 40; pass++) {
      for (let a = 0; a < TURNS; a++) {
        for (let b = 0; b < HEIGHTS; b++) {
          if (radius[a][b]) continue;
          const near = [
            radius[(a + 1) % TURNS][b],
            radius[(a - 1 + TURNS) % TURNS][b],
            radius[a][b + 1],
            radius[a][b - 1],
          ].filter(Boolean);
          if (near.length) radius[a][b] = near.reduce((sum, v) => sum + v, 0) / near.length;
        }
      }
    }
  }

  girth(turn: number, height: number) {
    const { radius } = this;
    const a = wrap((turn / (2 * PI)) * TURNS);
    const b = clamp(((height - LOWEST) / (HIGHEST - LOWEST)) * (HEIGHTS - 1), 0, HEIGHTS - 1.001);
    const i = Math.floor(a);
    const j = Math.floor(b);
    const next = (i + 1) % TURNS;
    return lerp(
      lerp(radius[i][j], radius[next][j], a - i),
      lerp(radius[i][j + 1], radius[next][j + 1], a - i),
      b - j,
    );
  }

  /** A point `gap` metres off his clothes. */
  out(turn: number, height: number, gap: number) {
    const r = this.girth(turn, height) + gap;
    return vec(Math.sin(turn) * r, height, ClothesFit.MIDDLE + Math.cos(turn) * r);
  }

  /** A belt between two heights. */
  strap(low: number, high: number, gap: number, thickness: number) {
    const segments = 72;
    const middle = (low + high) / 2;
    const points: number[] = [];
    const faces: number[] = [];
    const rings: [height: number, gap: number][] = [
      [low, gap],
      [low, gap + thickness],
      [high, gap + thickness],
      [high, gap],
    ];
    rings.forEach(([height, out], j) => {
      for (let i = 0; i <= segments; i++) {
        const turn = (i / segments) * 2 * PI;
        const r =
          Math.max(this.girth(turn, low), this.girth(turn, high), this.girth(turn, middle)) + out;
        points.push(Math.sin(turn) * r, height, ClothesFit.MIDDLE + Math.cos(turn) * r);
        if (i === segments) continue;
        const a = j * (segments + 1) + i;
        const b = ((j + 1) % rings.length) * (segments + 1) + i;
        faces.push(a, a + 1, b, a + 1, b + 1, b);
      }
    });
    return flatShape(points, faces);
  }

  /** Something round a forearm. `from` and `to` are metres along the arm from the shoulder. */
  cuff(
    id: OutfitId,
    side: number,
    from: number,
    to: number,
    radiusFrom: number,
    radiusTo: number,
    material: THREE.Material,
  ) {
    const mesh = put(
      this.t.on(id, `${side > 0 ? "Left" : "Right"}ForeArm`),
      new THREE.CylinderGeometry(radiusTo, radiusFrom, to - from, 28, 1, true),
      material,
    );
    const direction = vec(ARM.x * side, ARM.y, ARM.z);
    mesh.quaternion.setFromUnitVectors(UP, direction);
    mesh.position
      .set(SHOULDER.x * side, SHOULDER.y, SHOULDER.z)
      .addScaledVector(direction, (from + to) / 2);
    return mesh;
  }

  /**
   * Loose long sleeves: a copy of his arms, let out to the wanted width and carried by the same bones.
   *
   * @param length how far down the arm they go, in metres
   * @param width the radius they should have, by distance along the arm
   */
  sleeves(
    id: OutfitId,
    length: number,
    width: (along: number) => number,
    material: THREE.Material,
  ) {
    for (const arm of this.t.meshes) {
      if (materialOf(arm).name !== "Arms") continue;
      const sleeve = new THREE.SkinnedMesh(sleeveShape(arm, length, width), material);
      sleeve.castShadow = sleeve.receiveShadow = true;
      sleeve.frustumCulled = false;
      arm.parent!.add(this.t.add(id, sleeve));
      sleeve.bind(arm.skeleton, arm.bindMatrix);
    }
  }
}

const wrap = (turn: number) => ((turn % TURNS) + TURNS) % TURNS;

/** The width of the T-shirt's own sleeves, by distance along the arm. */
const shortSleeve = (along: number) => 0.0335 + 0.0045 * clamp(along / 0.0755, 0, 1);

function sleeveShape(arm: THREE.SkinnedMesh, to: number, width: (along: number) => number) {
  const from = 0.026;
  const { position, skinIndex, skinWeight } = arm.geometry.attributes;
  const index = arm.geometry.index!;
  const side = position.getX(0) > 0 ? 1 : -1;
  const p = vec();
  const onAxis = vec();
  const along = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    p.x *= side;
    along[i] = onAxis.subVectors(p, SHOULDER).dot(ARM);
  }

  const points: number[] = [];
  const bones: number[] = [];
  const weights: number[] = [];
  const faces: number[] = [];
  const copies = new Map<number, number>();
  const copy = (i: number) => {
    const done = copies.get(i);
    if (done !== undefined) return done;
    const s = clamp(along[i], from, to);
    p.fromBufferAttribute(position, i);
    p.x *= side;
    p.sub(onAxis.copy(ARM).multiplyScalar(along[i]).add(SHOULDER));
    const radius = p.length() || 1e-6;
    const loose = lerp(shortSleeve(s) + 0.0022, width(s), clamp((s - 0.07) / 0.035, 0, 1));
    p.multiplyScalar(Math.max(radius + 0.0032, loose) / radius);
    p.add(onAxis.copy(ARM).multiplyScalar(s).add(SHOULDER));
    points.push(p.x * side, p.y, p.z);
    for (let k = 0; k < 4; k++) {
      bones.push(skinIndex.getComponent(i, k));
      weights.push(skinWeight.getComponent(i, k));
    }
    const made = points.length / 3 - 1;
    copies.set(i, made);
    return made;
  };
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const above = corners.every((corner) => along[corner] < from);
    const below = corners.every((corner) => along[corner] > to);
    if (!above && !below) faces.push(...corners.map(copy));
  }

  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  shape.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(bones, 4));
  shape.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
  shape.setIndex(faces);
  const merged = mergeVertices(shape, 1e-5);
  merged.computeVertexNormals();
  return merged;
}
