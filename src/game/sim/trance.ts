import type { Move } from "../data/moves";
import { clamp, ease, lerp } from "../math";
import type { Facing } from "../types";

/*
 * A technique that is on no list. Night falls, and everything stands still but whoever does it. He touches the water,
 * and the water lifts the other one. Nobody can guard against it, and it works once in a round.
 */

/** What happens when, in steps since it began. */
export const TRANCE = {
  /** Both have drifted to where they are seen best. */
  marks: 46,
  /** His fingers touch the water. */
  touch: 170,
  /** The ripple reaches the other one, and lifts him. */
  strike: 192,
  /** He hangs as high as he gets. */
  top: 236,
  /** The water lets go of him, and the fight goes on. */
  release: 270,
} as const;

/** How far apart they stand in the water, in metres. */
const GAP = 1.5;
/** How high the water lifts somebody, in metres. */
const HEIGHT = 0.5;
/** The other one loses his health bit by bit: so many times, every so many steps. */
const DRAINS = 12;
const DRAIN_EVERY = 5;

/** Points of damage to a person, and the share of his health that a wooden man loses. */
export const TRANCE_DAMAGE = 48;
export const TRANCE_SHARE = 0.4;

export const MOON: Move = Object.freeze({
  id: "moon",
  name: "Moon in the water",
  clip: "Moon",
  rank: 4,
  length: 300,
  active: [0, 0],
  reach: 0,
  height: [0, 0],
  damage: TRANCE_DAMAGE,
  stun: 0,
  push: 0,
  cancel: [999, 999],
  next: {},
  hitStop: 0,
  sound: "hit",
  rate: 1,
} as const);

/** One that is going on. It is part of the match, so it is saved and loaded with it. */
export interface Trance {
  /** The place of whoever does it. */
  by: number;
  step: number;
  /** The way he faces. */
  facing: Facing;
  /** Where the two were when it began. */
  from: number;
  otherFrom: number;
  /** How high the other one was. Somebody who is caught in the air stays there. */
  height: number;
  /** Where the two drift to. */
  to: number;
  otherTo: number;
}

/** Finds room for both, as far apart as it looks best. */
export function marksFor(
  from: number,
  otherFrom: number,
  facing: Facing,
  { edge, apart }: { edge: number; apart: number },
) {
  const half = Math.min(GAP, apart - 0.1) / 2;
  const middle = clamp((from + otherFrom) / 2, half - edge, edge - half);
  return { to: middle - facing * half, otherTo: middle + facing * half };
}

const glide = (step: number, from: number, to: number) =>
  ease.inOut(clamp((step - from) / (to - from), 0, 1));

/**
 * Where both are at a step.
 *
 * @param softly the other one is set down again before the water lets go of him
 */
export function placesAt({ step, from, to, otherFrom, otherTo, height }: Trance, softly: boolean) {
  const share = glide(step, 4, TRANCE.marks);
  const up = glide(step, TRANCE.strike, TRANCE.top);
  const down = softly ? glide(step, TRANCE.top + 4, TRANCE.release) : 0;
  return {
    x: lerp(from, to, share),
    otherX: lerp(otherFrom, otherTo, share),
    otherY: lerp(height, HEIGHT, up) * (1 - down),
  };
}

/** What somebody loses in this step, out of all that he loses in the water. */
export function drainAt(step: number, total: number) {
  const since = step - TRANCE.strike;
  if (since < 0 || since % DRAIN_EVERY || since >= DRAINS * DRAIN_EVERY) return 0;
  const lost = (times: number) => Math.round((total * times) / DRAINS);
  const times = since / DRAIN_EVERY;
  return lost(times + 1) - lost(times);
}
