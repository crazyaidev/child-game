/** One step of the fight, in seconds. The fight always runs at 60 steps a second, whatever the screen does. */
export const FRAME = 1 / 60;
/** How far from the middle of the mat a fighter can go, in metres. */
export const MAT_EDGE = 1.55;
export const PI = Math.PI;

export const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));
export const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;
export const smoothstep = (value: number, from: number, to: number) =>
  ease.inOut(clamp((value - from) / (to - from), 0, 1));

export const ease = {
  inOut: (t: number) => t * t * (3 - 2 * t),
  out: (t: number) => 1 - (1 - t) ** 3,
};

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
