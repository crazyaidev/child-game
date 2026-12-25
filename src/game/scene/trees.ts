import * as THREE from "three";
import { lerp, PI } from "../math";
import { Random } from "../sim/random";
import type { Triple } from "../types";
import { matte, paint } from "./parts";
import { repeat, type Placed } from "./masonry";
import { weather } from "./surfaces";

/** Bark that runs up the trunk. */
const bark = (dark: string, light: string) =>
  matte("#fff", {
    roughness: 1,
    bumpScale: 4,
    map: paint(
      128,
      256,
      (g, w, h) => {
        g.fillStyle = dark;
        g.fillRect(0, 0, w, h);
        const { next } = new Random(77);
        for (let i = 0; i < 130; i++) {
          g.fillStyle = next() < 0.5 ? light : "rgb(0 0 0/.4)";
          g.globalAlpha = 0.2 + next() * 0.4;
          g.beginPath();
          g.ellipse(next() * w, next() * h, 3 + next() * 7, 8 + next() * 22, 0, 0, 7);
          g.fill();
        }
        g.globalAlpha = 1;
        weather(g, 0.3, { cells: 6, octaves: 4, seed: 21, tile: 256 });
      },
      [2, 5],
    ),
  });

/** A tuft of pine needles, seen from above. */
const needles = () =>
  paint(128, 128, (g) => {
    g.translate(64, 64);
    const { next } = new Random(5);
    for (let i = 0; i < 190; i++) {
      const angle = next() * 2 * PI;
      const from = next() * 20;
      const to = 34 + next() * 28;
      const bend = (next() - 0.5) * 0.3;
      g.strokeStyle = `hsl(${96 + next() * 40} ${24 + next() * 16}% ${14 + next() * 24}%)`;
      g.lineWidth = 1.6 + next() * 1.2;
      g.beginPath();
      g.moveTo(Math.cos(angle) * from, Math.sin(angle) * from);
      g.lineTo(Math.cos(angle + bend) * to, Math.sin(angle + bend) * to);
      g.stroke();
    }
  });

/** An old pine: a bent trunk, and flat clouds of needles on its branches. */
export function pine({
  at,
  high,
  lean,
  seed,
}: {
  at: Triple;
  high: number;
  lean: number;
  seed: number;
}) {
  const tree = new THREE.Group();
  const { next } = new Random(seed);
  const wood = bark("#4a3a2c", "#8a7058");
  const point = (t: number) =>
    new THREE.Vector3(
      lean * t * t * high + Math.sin(t * 5 + seed) * 0.12 * high * t,
      t * high,
      Math.cos(t * 4 + seed) * 0.08 * high * t,
    );
  const trunk = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => point(i / 8)));
  const tapered = (curve: THREE.Curve<THREE.Vector3>, from: number, to: number, steps: number) => {
    const shape = new THREE.TubeGeometry(curve, steps, 1, 9);
    const { position } = shape.attributes;
    const middle = new THREE.Vector3();
    const p = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      const t = Math.floor(i / 10) / steps;
      curve.getPointAt(t, middle);
      p.fromBufferAttribute(position, i).sub(middle);
      const r = lerp(from, to, t) * (1 + 0.12 * Math.sin(i * 3.1 + t * 20));
      p.multiplyScalar(r).add(middle);
      position.setXYZ(i, p.x, p.y, p.z);
    }
    shape.computeVertexNormals();
    return new THREE.Mesh(shape, wood);
  };
  tree.add(tapered(trunk, high * 0.05, high * 0.014, 26));

  const tufts: (Omit<Placed, "picture"> & { tint: string })[] = [];
  const cloud = (middle: THREE.Vector3, wide: number) => {
    const count = Math.round(26 + wide * 46);
    for (let i = 0; i < count; i++) {
      const angle = next() * 2 * PI;
      const r = Math.sqrt(next()) * wide;
      const rise = (1 - (r / wide) ** 2) * wide * 0.3;
      tufts.push({
        at: [
          middle.x + Math.cos(angle) * r,
          middle.y + rise * (0.3 + next() * 0.8) - 0.02,
          middle.z + Math.sin(angle) * r * 0.75,
        ],
        size: 0.2 + next() * 0.16,
        turned: [-PI / 2 + (next() - 0.5) * 1.5, (next() - 0.5) * 1.5, next() * 7],
        tint: `hsl(${88 + next() * 34} 22% ${52 + next() * 34}%)`,
      });
    }
  };
  const branches = 7;
  for (let i = 0; i < branches; i++) {
    const t = lerp(0.42, 0.97, i / (branches - 1));
    const from = trunk.getPointAt(t);
    const angle = i * 2.4 + seed;
    const length = high * lerp(0.42, 0.14, i / (branches - 1)) * (0.85 + next() * 0.3);
    const to = from
      .clone()
      .add(
        new THREE.Vector3(Math.cos(angle) * length, length * 0.12, Math.sin(angle) * length * 0.6),
      );
    const bend = from.clone().lerp(to, 0.5);
    bend.y -= length * 0.08;
    tree.add(
      tapered(new THREE.QuadraticBezierCurve3(from, bend, to), high * 0.013, high * 0.004, 8),
    );
    cloud(to, length * 0.62);
    if (length > high * 0.25)
      cloud(
        from
          .clone()
          .lerp(to, 0.55)
          .setY(to.y + 0.02),
        length * 0.36,
      );
  }
  const leaves = matte("#fff", {
    map: needles(),
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 1,
  });
  tree.add(repeat(new THREE.PlaneGeometry(1, 1), leaves, tufts));
  tree.position.set(...at);
  return tree;
}
