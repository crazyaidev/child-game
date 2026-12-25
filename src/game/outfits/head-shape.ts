import * as THREE from "three";
import { clamp, lerp, PI } from "../math";
import { vec } from "../scene/parts";
import type { Triple } from "../types";

const TURNS = 48;
const TILTS = 26;

/**
 * How far a fighter's hair sticks out in every direction, measured on his own model, so hats fit. Directions are given
 * as `turn` (0 is the front, half a circle is the back) and `tilt` (0 is straight up), both in radians.
 */
export class HeadShape {
  private readonly distance: Float32Array[];

  constructor(
    hair: readonly THREE.Mesh[],
    readonly centre: Triple,
  ) {
    this.distance = this.smooth(this.fillGaps(this.measure(hair)));
  }

  private measure(hair: readonly THREE.Mesh[]) {
    const [cx, cy, cz] = this.centre;
    const far = Array.from({ length: TURNS }, () => new Float32Array(TILTS));
    for (const mesh of hair) {
      const p = mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) - cx;
        const y = p.getY(i) - cy;
        const z = p.getZ(i) - cz;
        const r = Math.hypot(x, y, z);
        const turn = wrap((Math.atan2(x, z) / (2 * PI)) * TURNS);
        const tilt = (Math.acos(y / r) / PI) * (TILTS - 1);
        for (const a of [Math.floor(turn), Math.ceil(turn) % TURNS]) {
          for (const b of [Math.floor(tilt), Math.ceil(tilt)]) far[a][b] = Math.max(far[a][b], r);
        }
      }
    }
    return far;
  }

  /** Where there is no hair, takes the average of the neighbours that have some. */
  private fillGaps(far: Float32Array[]) {
    for (let pass = 0; pass < 30; pass++) {
      for (let a = 0; a < TURNS; a++) {
        for (let b = 0; b < TILTS; b++) {
          if (far[a][b]) continue;
          const near = [
            far[(a + 1) % TURNS][b],
            far[(a - 1 + TURNS) % TURNS][b],
            far[a][b + 1],
            far[a][b - 1],
          ].filter(Boolean);
          if (near.length) far[a][b] = near.reduce((sum, v) => sum + v, 0) / near.length;
        }
      }
    }
    return far;
  }

  private smooth(far: Float32Array[]) {
    for (let pass = 0; pass < 3; pass++) {
      const was = far.map((row) => row.slice());
      for (let a = 0; a < TURNS; a++) {
        for (let b = 0; b < TILTS; b++) {
          const sum =
            was[a][b] * 2 +
            was[(a + 1) % TURNS][b] +
            was[(a + TURNS - 1) % TURNS][b] +
            was[a][Math.min(TILTS - 1, b + 1)] +
            was[a][Math.max(0, b - 1)];
          far[a][b] = Math.max(was[a][b] * 0.985, sum / 6);
        }
      }
    }
    return far;
  }

  private radius(turn: number, tilt: number) {
    const a = wrap((turn / (2 * PI)) * TURNS);
    const b = clamp((tilt / PI) * (TILTS - 1), 0, TILTS - 1.001);
    const i = Math.floor(a);
    const j = Math.floor(b);
    const at = (x: number, y: number) => this.distance[x % TURNS][Math.min(TILTS - 1, y)];
    return lerp(
      lerp(at(i, j), at(i + 1, j), a - i),
      lerp(at(i, j + 1), at(i + 1, j + 1), a - i),
      b - j,
    );
  }

  /** A point on his hair, or `gap` metres off it. */
  at = (turn: number, tilt: number, gap = 0) => {
    const r = this.radius(turn, tilt) + gap;
    return vec(
      this.centre[0] + Math.sin(turn) * Math.sin(tilt) * r,
      this.centre[1] + Math.cos(tilt) * r,
      this.centre[2] + Math.cos(turn) * Math.sin(tilt) * r,
    );
  };

  /** The same, by height instead of tilt. */
  atHeight = (turn: number, height: number, gap: number) => {
    let tilt = 1.2;
    for (let i = 0; i < 12; i++) tilt += (this.at(turn, tilt, gap).y - height) * 4;
    return this.at(turn, clamp(tilt, 0.05, 3), gap);
  };

  /** A ring round his head. `low` and `high` are heights by turn; `flare` leans it outwards. */
  band = (
    low: (turn: number) => number,
    high: (turn: number) => number,
    gap: number,
    thickness: number,
    flare = 0,
    segments = 72,
  ) => {
    const points: number[] = [];
    const faces: number[] = [];
    for (let i = 0; i <= segments; i++) {
      const turn = (i / segments) * 2 * PI;
      const bottom = this.atHeight(turn, low(turn), gap);
      const upper = this.atHeight(turn, Math.min(high(turn), low(turn) + 0.02), gap);
      const out = vec(Math.sin(turn), 0, Math.cos(turn));
      const top = vec(
        lerp(bottom.x, upper.x, 0.35),
        high(turn),
        lerp(bottom.z, upper.z, 0.35),
      ).addScaledVector(out, flare * (high(turn) - low(turn)));
      points.push(bottom.x, low(turn), bottom.z);
      points.push(top.x, top.y, top.z);
      points.push(top.x - out.x * thickness, top.y, top.z - out.z * thickness);
      points.push(bottom.x - out.x * thickness, low(turn), bottom.z - out.z * thickness);
      if (i === segments) continue;
      for (let side = 0; side < 4; side++) {
        const a = i * 4 + side;
        const b = i * 4 + ((side + 1) % 4);
        faces.push(a, a + 4, b, b, a + 4, b + 4);
      }
    }
    return flatShape(points, faces);
  };
}

const wrap = (turn: number) => ((turn % TURNS) + TURNS) % TURNS;

/** A shape from points and faces, with sharp edges. */
export function flatShape(points: number[], faces: number[]) {
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  indexed.setIndex(faces);
  const geometry = indexed.toNonIndexed();
  geometry.computeVertexNormals();
  return geometry;
}
