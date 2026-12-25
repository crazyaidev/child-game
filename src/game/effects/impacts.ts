import type { Random } from "../sim/random";
import type { Particles } from "./particles";

/** What a piece of gear leaves in the air when it lands. */
export type ImpactId = "feather" | "drop" | "soap" | "ring" | "paint" | "foam";

type Impact = (
  particles: Particles,
  random: Random,
  x: number,
  y: number,
  count: number,
  tint?: string,
) => void;

export const IMPACTS: Record<ImpactId, Impact> = {
  feather(particles, { next }, x, y, count) {
    for (let i = 0; i < count; i++) {
      particles.emit(particles.pictures.feather, {
        x,
        y,
        vx: (next() - 0.5) * 1.6,
        vy: 0.3 + next() * 1.1,
        gravity: 1.1,
        spin: (next() - 0.5) * 5,
        angle: next() * 6,
        from: 0.075,
        to: 0.075,
        sways: true,
        life: Math.trunc(44 + next() * 26),
      });
    }
  },

  drop(particles, { next }, x, y, count) {
    for (let i = 0; i < count; i++) {
      particles.emit(particles.pictures.drop, {
        x,
        y,
        vx: (next() - 0.5) * 2.6,
        vy: 0.5 + next() * 2,
        gravity: 7,
        angle: (next() - 0.5) * 0.6,
        from: 0.055,
        to: 0.035,
        life: Math.trunc(26 + next() * 14),
        bounces: true,
      });
    }
    particles.emit(particles.pictures.ring, {
      x,
      y,
      from: 0.08,
      to: 0.46,
      life: 13,
      tint: "#7cc8ff",
    });
  },

  soap(particles, { next }, x, y, count) {
    for (let i = 0; i < count; i++) {
      particles.emit(particles.pictures.soap, {
        x: x + (next() - 0.5) * 0.1,
        y: y + (next() - 0.5) * 0.1,
        vx: (next() - 0.5) * 1.1,
        vy: 0.1 + next() * 0.7,
        gravity: -0.2,
        from: 0.03 + next() * 0.05,
        to: 0.05,
        life: Math.trunc(20 + next() * 20),
      });
    }
    particles.emit(particles.pictures.ring, {
      x,
      y,
      from: 0.16,
      to: 0.52,
      life: 10,
      tint: "#ffd3f2",
    });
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
      particles.emit(particles.pictures.star, {
        x,
        y,
        vx: (next() - 0.5) * 2.6,
        vy: 0.4 + next() * 1.6,
        gravity: 4,
        spin: (next() - 0.5) * 9,
        from: 0.05,
        to: 0.02,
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
