import * as THREE from "three";
import { vec } from "../scene/parts";

const POINTS = 14;
/** How long a piece of it stays, in frames. */
const LIFE = 9;
const NOWHERE = vec(0, -9, 0);

/** The coloured ribbon behind a swing. */
export class Trail {
  private readonly geometry = new THREE.BufferGeometry();
  private readonly positions = new Float32Array(POINTS * 6);
  private readonly colours = new Float32Array(POINTS * 8);
  private readonly mesh: THREE.Mesh;
  private readonly colour: THREE.Color;
  private readonly pieces: { inner: THREE.Vector3; outer: THREE.Vector3; age: number }[] = [];

  constructor(scene: THREE.Scene, colour: string) {
    const faces: number[] = [];
    for (let i = 0; i < POINTS - 1; i++) {
      faces.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(this.colours, 4));
    this.geometry.setIndex(faces);
    this.colour = new THREE.Color(colour);
    this.mesh = new THREE.Mesh(
      this.geometry,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  /** Adds a piece between two points, or with `null` lets the ribbon fade. */
  update(inner: THREE.Vector3 | null, outer: THREE.Vector3, seconds: number) {
    const { pieces, colour } = this;
    for (const piece of pieces) piece.age += seconds * 60;
    if (inner) pieces.unshift({ inner: inner.clone(), outer: outer.clone(), age: 0 });
    while (pieces.length > POINTS || (pieces.length && pieces[pieces.length - 1].age > LIFE)) {
      pieces.pop();
    }
    this.mesh.visible = pieces.length > 1;
    for (let i = 0; i < POINTS; i++) {
      const piece = pieces[Math.min(i, pieces.length - 1)];
      const a = piece?.inner ?? NOWHERE;
      const b = piece?.outer ?? NOWHERE;
      const alpha = i < pieces.length ? 0.85 * Math.max(0, 1 - piece.age / LIFE) : 0;
      this.positions.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
      this.colours.set(
        [colour.r, colour.g, colour.b, alpha * 0.15, colour.r, colour.g, colour.b, alpha],
        i * 8,
      );
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }
}
