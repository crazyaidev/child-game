import { clamp, ease } from "../../math";
import { TRANCE } from "../../sim/trance";

/*
 * What the water and the sky do, and when. Everything is worked out from the step the match is in, so an online match
 * can go back a few steps, and the picture simply follows.
 */

/** Runs from 0 to 1 between two steps, slowly at both ends. */
export const glide = (time: number, from: number, to: number) =>
  ease.inOut(clamp((time - from) / (to - from), 0, 1));

/** Comes and goes again: 0 before and after, 1 in between. */
export const spell = (time: number, from: number, full: number, fades: number, to: number) =>
  Math.min(glide(time, from, full), 1 - glide(time, fades, to));

/** Steps in which the day comes back, once the fight goes on. */
export const DAWN = 52;
/** Petals go on falling for this many steps. */
export const LAST_PETALS = 190;

export const SCRIPT = {
  /** The night spreads from his feet until nothing is left of the day. */
  nightFrom: 6,
  nightTo: 58,
  /** The moon comes up while he lifts it. */
  moonFrom: 22,
  moonTo: 70,
  /** He opens his arms, and the flowers open one after the other. */
  bloomFrom: 80,
  bloomTo: 150,
  /** Four characters, one after the other. */
  writeFrom: 72,
  writeEach: 13,
  writeTo: 150,
  /** Others who look like him stand all round. */
  crowdFrom: 118,
  crowdTo: 156,
  touch: TRANCE.touch,
  strike: TRANCE.strike,
  top: TRANCE.top,
  release: TRANCE.release,
} as const;
