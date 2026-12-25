import type { Random } from "../sim/random";
import type { Particles } from "./particles";

/** What a piece of gear leaves in the air when it lands. */
export type ImpactId = "grain" | "ring" | "paint" | "foam";

type Impact = (
  particles: Particles,
  random: Random,
  x: number,
  y: number,
  count: number,
  tint?: string,
) => void;

export const IMPACTS: Record<ImpactId, Impact> = {
  /** A little dust and a few grains, where a cloth bag has landed. */
  grain(particles, { next }, x, y, count) {
    particles.emit(particles.pictures.cloud, {
      x,
      y,
      from: 0.08,
      to: 0.28,
      life: 16,
      tint: "#e6d6b2",
    });
    for (let i = 0; i < count; i++) {
      particles.emit(particles.pictures.ember, {
        x,
        y,
        vx: (next() - 0.5) * 2.2,
        vy: 0.5 + next() * 1.4,
        gravity: 7,
        from: 0.012,
        to: 0.009,
        life: Math.trunc(22 + next() * 14),
        bounces: true,
        tint: "#d9b36a",
      });
    }
  },

  ring(particles, { next }, x, y, count) {
    for (let i = 0; i < 2; i++) {
      particles.emit(particles.pictures.thinRing, {
        x,
        y,
        from: 0.08 + 0.05 * i,
        to: 0.34 + 0.18 * i,
        life: 11 + 5 * i,
        tint: "#fff3c4",
      });
    }
    for (let i = 0; i < count / 2; i++) {
      particles.emit(particles.pictures.spark, {
        x,
        y,
        vx: (next() - 0.5) * 3.2,
        vy: 0.4 + next() * 1.8,
        gravity: 4,
        darts: true,
        from: 0.022,
        to: 0.006,
        life: Math.trunc(18 + next() * 10),
      });
    }
  },

  paint(particles, { next }, x, y, count, tint = "#ff5a36") {
    particles.emit(particles.pictures.splat, {
      x,
      y,
      z: 0.3,
      from: 0.14,
      to: 0.4,
      life: 17,
      angle: next() * 6,
      tint,
    });
    for (let i = 0; i < count; i++) {
      particles.emit(particles.pictures.drip, {
        x,
        y,
        vx: (next() - 0.5) * 2.8,
        vy: 0.5 + next() * 2.1,
        gravity: 7,
        angle: (next() - 0.5) * 0.8,
        from: 0.06,
        to: 0.035,
        life: Math.trunc(28 + next() * 14),
        bounces: true,
        tint,
      });
    }
  },

  foam(particles, { next }, x, y, count) {
    for (let i = 0; i < count; i++) {
      particles.emit(particles.pictures.puff, {
        x: x + (next() - 0.5) * 0.14,
        y: y + (next() - 0.5) * 0.12,
        vx: (next() - 0.5) * 1.3,
        vy: 0.1 + next() * 0.8,
        gravity: 1.4,
        angle: next() * 6,
        from: 0.06 + next() * 0.05,
        to: 0.13,
        life: Math.trunc(22 + next() * 16),
      });
    }
  },
};
