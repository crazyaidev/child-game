/** One step of the fight, in seconds. The fight always runs at 60 steps a second, whatever the screen does. */
export const FRAME = 1 / 60;
/** How far from the middle of the platform anybody can go, in metres. */
export const ARENA_EDGE = 2.5;
export const PI = Math.PI;

export const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));
export const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;
export const smoothstep = (value: number, from: number, to: number) =>
  ease.inOut(clamp((value - from) / (to - from), 0, 1));

export const ease = {
  inOut: (t: number) => t * t * (3 - 2 * t),
  out: (t: number) => 1 - (1 - t) * (1 - t) * (1 - t),
};

/**
 * Swings like `Math.sin`, but is made of plain arithmetic, which every browser rounds the same way. The fight itself
 * uses only this one: in an online match, a difference in the last digit would grow.
 */
export function sway(angle: number) {
  const turns = angle / (2 * PI);
  const half = 2 * (turns - Math.floor(turns + 0.5));
  const arc = 4 * half * (1 - Math.abs(half));
  return arc + 0.225 * (arc * Math.abs(arc) - arc);
}

/** True when a box in front of an attacker touches a target standing at `targetX`. */
export function boxHits(
  attackerX: number,
  facing: number,
  [near, far, low, high]: readonly [number, number, number, number],
  targetX: number,
  targetHalfWidth: number,
  targetBottom: number,
  targetTop: number,
) {
  const a = attackerX + facing * near;
  const b = attackerX + facing * far;
  const left = Math.min(a, b);
  const right = Math.max(a, b);
  return (
    right > targetX - targetHalfWidth &&
    left < targetX + targetHalfWidth &&
    high > targetBottom &&
    low < targetTop
  );
}
