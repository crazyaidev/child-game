import * as THREE from "three";
import { clamp, lerp } from "../math";
import { throwAway, vec } from "../scene/parts";
import type { Triple } from "../types";

/** A rounded bar that cloth can't go through: both ends and its radius. */
export type Capsule = readonly [THREE.Vector3, THREE.Vector3, number];

/** Keeps a cape behind its wearer. */
export interface Hull {
  /** Which way is sideways for him, in the room. */
  side: THREE.Vector3;
  /** Moves a point out of his clothes, and behind him. */
  fit(point: THREE.Vector3): void;
}

export interface ClothOptions {
  length: number;
  /** How much wider it is at the bottom than at the top. */
  flare?: number;
  material: THREE.Material;
  drag?: number;
  gravity?: number;
  /** How hard it resists creasing across, from 0 to 1. */
  stiffness?: number;
}

/** Pulls two points towards a length: from, to, length. */
type Link = readonly [number, number, number];

const STEPS_PER_SECOND = 90;
const PASSES = 5;

const difference = vec();
const offset = vec();

/** A grid of points on springs, pinned along its first row, kept outside the wearer's body and off the floor. */
export class Cloth {
  readonly mesh: THREE.Mesh;
  private readonly geometry = new THREE.BufferGeometry();
  private readonly vertices: THREE.BufferAttribute;
  private readonly points: THREE.Vector3[];
  private readonly before: THREE.Vector3[];
  private readonly pinned: THREE.Vector3[];
  private readonly links: Link[] = [];
  /** Neighbours in a row, and how close together they may get sideways. */
  private readonly spreads: Link[] = [];
  /** Points two apart in a row, and how close together they may get before it creases. */
  private readonly creases: Link[] = [];
  private readonly rowHeight: number;
  private readonly drag: number;
  private readonly fall: number;
  private readonly stiffness: number;
  private fresh = true;
  private time = 0;

  constructor(
    scene: THREE.Scene,
    private readonly columns: number,
    private readonly rows: number,
    private readonly pins: readonly Triple[],
    options: ClothOptions,
  ) {
    const { length, flare = 1, material, drag = 0.965, gravity = 9.8, stiffness = 0 } = options;
    const count = columns * rows;
    this.drag = drag;
    this.fall = gravity / STEPS_PER_SECOND ** 2;
    this.stiffness = stiffness;
    this.rowHeight = length / (rows - 1);
    this.points = Array.from({ length: count }, () => vec());
    this.before = Array.from({ length: count }, () => vec());
    this.pinned = Array.from({ length: columns }, () => vec());
    this.connect(flare);

    const uvs: number[] = [];
    const faces: number[] = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        uvs.push(column / (columns - 1), 1 - row / (rows - 1));
        if (column < columns - 1 && row < rows - 1) {
          const a = row * columns + column;
          faces.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1);
        }
      }
    }
    this.vertices = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    this.geometry.setAttribute("position", this.vertices);
    this.geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    this.geometry.setIndex(faces);
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  private connect(flare: number) {
    const { columns, rows, rowHeight } = this;
    const widths = this.pins.slice(1).map((pin, i) => vec(...this.pins[i]).distanceTo(vec(...pin)));
    for (let row = 0; row < rows; row++) {
      const wider = lerp(1, flare, row / (rows - 1));
      for (let column = 0; column < columns; column++) {
        const a = row * columns + column;
        const width = widths[column] * wider;
        if (row < rows - 1) this.links.push([a, a + columns, rowHeight]);
        if (column < columns - 1 && row) this.links.push([a, a + 1, width]);
        if (column < columns - 1 && row < rows - 1) {
          const diagonal = Math.hypot(rowHeight, width);
          this.links.push([a, a + columns + 1, diagonal], [a + 1, a + columns, diagonal]);
        }
        if (row && column < columns - 1) this.spreads.push([a, a + 1, width * 0.55]);
        if (row && column < columns - 2 && this.stiffness) {
          const pair = (widths[column] + widths[column + 1]) * wider;
          this.creases.push([a, a + 2, pair * 0.9]);
        }
      }
    }
  }

  show(visible: boolean) {
    if (visible !== this.mesh.visible) this.fresh = true;
    this.mesh.visible = visible;
  }

  dispose() {
    this.mesh.removeFromParent();
    throwAway(this.mesh);
  }

  /** The fighter turned round, and he turns by mirroring. */
  mirror(x: number) {
    for (const p of this.points) p.x = 2 * x - p.x;
    for (const p of this.before) p.x = 2 * x - p.x;
  }

  /**
   * @param bone where the pins hang from
   * @param body what it can't go through
   * @param backward which way is behind him
   */
  update(
    bone: THREE.Matrix4,
    body: readonly Capsule[],
    backward: THREE.Vector3,
    seconds: number,
    hull?: Hull,
  ) {
    this.pins.forEach((pin, i) => this.pinned[i].set(...pin).applyMatrix4(bone));
    if (this.points[0].distanceToSquared(this.pinned[0]) > 0.12) this.fresh = true;
    if (this.fresh) {
      this.fresh = false;
      this.hang(backward);
      for (let i = 0; i < 40; i++) this.step(body, hull);
    }
    this.time = Math.min(this.time + seconds, 0.05);
    while (this.time >= 1 / STEPS_PER_SECOND) {
      this.time -= 1 / STEPS_PER_SECOND;
      this.step(body, hull);
    }
    this.points.forEach((p, i) => this.vertices.setXYZ(i, p.x, p.y, p.z));
    this.vertices.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }

  /** Starts it hanging straight down, a little behind him. */
  private hang(backward: THREE.Vector3) {
    const { columns, rows } = this;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const p = this.points[row * columns + column];
        p.copy(this.pinned[column]).addScaledVector(backward, (0.05 * row) / rows);
        p.y -= this.rowHeight * row * 0.96;
        this.before[row * columns + column].copy(p);
      }
    }
  }

  private step(body: readonly Capsule[], hull?: Hull) {
    const { points, before, columns } = this;
    for (let i = columns; i < points.length; i++) {
      const p = points[i];
      difference.subVectors(p, before[i]).multiplyScalar(this.drag);
      const speed = difference.length();
      if (speed > 0.06) difference.multiplyScalar(0.06 / speed);
      before[i].copy(p);
      p.add(difference);
      p.y -= this.fall;
    }
    for (let pass = 0; pass < PASSES; pass++) {
      for (let i = 0; i < columns; i++) points[i].copy(this.pinned[i]);
      this.pullTogether();
      this.resistCreases();
      if (hull) this.spreadOut(hull.side);
      for (let i = columns; i < points.length; i++) this.pushOut(i, body, hull);
    }
  }

  private pullTogether() {
    const { points, columns } = this;
    for (const [a, b, length] of this.links) {
      difference.subVectors(points[b], points[a]);
      const distance = difference.length() || 1e-6;
      const error = (distance - length) / distance;
      if (a < columns) {
        // the first row is pinned, so only the other end moves
        if (b >= columns) points[b].addScaledVector(difference, -error);
      } else {
        points[a].addScaledVector(difference, 0.5 * error);
        points[b].addScaledVector(difference, -0.5 * error);
      }
    }
  }

  private resistCreases() {
    const { points } = this;
    for (const [a, b, length] of this.creases) {
      difference.subVectors(points[b], points[a]);
      const distance = difference.length() || 1e-6;
      if (distance >= length) continue;
      const error = ((distance - length) / distance) * this.stiffness * 0.5;
      points[a].addScaledVector(difference, error);
      points[b].addScaledVector(difference, -error);
    }
  }

  /** Keeps the columns in order from side to side, so it never folds over itself. */
  private spreadOut(side: THREE.Vector3) {
    const { points } = this;
    for (const [a, b, length] of this.spreads) {
      const apart = difference.subVectors(points[b], points[a]).dot(side);
      if (apart >= length) continue;
      const push = (length - apart) * 0.5;
      points[a].addScaledVector(side, -push);
      points[b].addScaledVector(side, push);
    }
  }

  private pushOut(index: number, body: readonly Capsule[], hull?: Hull) {
    const p = this.points[index];
    for (const [a, b, radius] of body) {
      difference.subVectors(b, a);
      const share = offset.subVectors(p, a).dot(difference) / (difference.lengthSq() || 1);
      difference.multiplyScalar(clamp(share, 0, 1)).add(a);
      offset.subVectors(p, difference);
      const distance = offset.length();
      if (distance < radius) {
        p.copy(difference).addScaledVector(offset, radius / (distance || 1e-6));
      }
    }
    hull?.fit(p);
    if (p.y < 0.012) {
      p.y = 0.012;
      this.before[index].lerp(p, 0.4);
    }
  }
}
