import type { Move } from "../data/moves";
import { ease } from "../math";

/** How far gear on a cord is out at a frame of the animation: 0 is in the hand, 1 is all the way out. */
export function cordOut(move: Move, frame: number) {
  const [leaves, out, turns, home] = move.cord!;
  if (frame <= leaves || frame >= home) return 0;
  if (frame < out) return ease.out((frame - leaves) / (out - leaves));
  if (frame < turns) return 1;
  const back = (frame - turns) / (home - turns);
  return 1 - back * (0.32 + 0.68 * back);
}
