import * as THREE from "three";
import { FRAME } from "../math";
import type { Random } from "../sim/random";
import { matte, put } from "./parts";

type Plush = "bear" | "bunny" | "duck" | "penguin" | "elephant";

const COLOURS: Record<Plush, readonly [fur: string, belly: string]> = {
  bear: ["#b9783a", "#f3dcb8"],
  bunny: ["#f4ece0", "#f0a9a0"],
  duck: ["#f7c93d", "#ee8a2e"],
  penguin: ["#31406e", "#fff6e6"],
  elephant: ["#8fa3bd", "#c9d5e4"],
};
const SEATS: readonly Plush[] = ["bunny", "duck", "bear", "elephant", "penguin", "bear", "bunny"];
const BENCH_HEIGHT = 0.262;

/** Plush toys watch from the bench and hop at a good hit. */
export class Crowd {
  private readonly toys: { group: THREE.Group; y: number; speed: number; sway: number }[];

  constructor(
    room: THREE.Group,
    private readonly random: Random,
  ) {
    this.toys = SEATS.map((kind, i) => {
      const group = buildPlush(kind);
      const x = -1.62 + i * 0.54;
      group.position.set(x, BENCH_HEIGHT, -1.5);
      group.rotation.y = -x * 0.16;
      if (i === 5) group.scale.setScalar(0.82);
      room.add(group);
      return { group, y: 0, speed: 0, sway: random.next() * 6 };
    });
  }

  /** `joy` runs from 0 to 1. */
  cheer(joy: number) {
    for (const toy of this.toys) {
      if (toy.y <= 0 && this.random.next() < 0.35 + joy * 0.5) {
        toy.speed = 0.55 + this.random.next() * 0.7 * joy;
      }
    }
  }

  step() {
    for (const toy of this.toys) {
      if (!toy.speed && toy.y <= 0) continue;
      toy.y += toy.speed * FRAME;
      toy.speed -= 4.2 * FRAME;
      if (toy.y <= 0) toy.y = toy.speed = 0;
    }
  }

  draw(clock: number) {
    for (const { group, y, sway } of this.toys) {
      group.position.y = BENCH_HEIGHT + y;
      group.rotation.z =
        0.05 * Math.sin(clock * 1.6 + sway) + (y > 0 ? 0.12 * Math.sin(clock * 22) : 0);
    }
  }
}

const ball = new THREE.SphereGeometry(1, 18, 12);

function buildPlush(kind: Plush) {
  const g = new THREE.Group();
  const plush = (colour: string) => matte(colour, { roughness: 1 });
  const [A, B] = COLOURS[kind].map(plush);
  const D = plush("#22180f");

  put(g, ball, A, [0, 0.09, 0], [0.088, 0.1, 0.078]);
  put(
    g,
    ball,
    kind === "penguin" || kind === "bear" ? B : A,
    [0, 0.085, 0.03],
    [0.062, 0.074, 0.056],
  );
  put(g, ball, A, [0, 0.225, 0.008], [0.082, 0.076, 0.074]);
  for (const s of [-1, 1]) {
    put(g, ball, D, [0.03 * s, 0.236, 0.077], 0.0095);
    put(g, ball, A, [0.082 * s, 0.115, 0.02], [0.026, 0.05, 0.028], [0, 0, 0.5 * s]);
    put(
      g,
      ball,
      kind === "duck" || kind === "penguin" ? plush("#ee8a2e") : A,
      [0.045 * s, 0.014, 0.062],
      [0.033, 0.024, 0.045],
    );
    if (kind === "bear") {
      put(g, ball, A, [0.058 * s, 0.292, 0], 0.03);
      put(g, ball, B, [0.058 * s, 0.292, 0.014], 0.018);
    }
    if (kind === "bunny") {
      put(g, ball, A, [0.032 * s, 0.355, 0], [0.02, 0.078, 0.016], [0, 0, -0.16 * s]);
      put(g, ball, B, [0.033 * s, 0.355, 0.011], [0.011, 0.056, 0.01], [0, 0, -0.16 * s]);
    }
    if (kind === "elephant") {
      put(g, ball, A, [0.095 * s, 0.235, -0.005], [0.052, 0.058, 0.016], [0, 0.35 * s, 0]);
    }
  }
  if (kind === "bear" || kind === "bunny") {
    put(g, ball, B, [0, 0.208, 0.066], [0.034, 0.026, 0.022]);
    put(g, ball, D, [0, 0.217, 0.086], [0.012, 0.009, 0.008]);
  }
  if (kind === "duck" || kind === "penguin") {
    put(g, ball, plush("#ee8a2e"), [0, 0.213, 0.08], [0.032, 0.013, 0.032]);
  }
  if (kind === "elephant") {
    for (let i = 0; i < 5; i++) {
      put(g, ball, A, [0, 0.205 - 0.022 * i, 0.078 + 0.012 * Math.sin(i)], 0.021 - 0.0018 * i);
    }
  }
  g.traverse((o) => {
    if (o instanceof THREE.Mesh && o.scale.x < 0.05) o.castShadow = false;
  });
  return g;
}
