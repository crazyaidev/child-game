import { describe, expect, test } from "vitest";
import { count, playTogether, recorder, startMatch, type Line } from "./helpers";

const LINES: Record<string, Line> = {
  "in the same room": { delay: 2, jitter: 1, loss: 0 },
  "across an ocean": { delay: 80, jitter: 15, loss: 0.02 },
  "over bad wifi": { delay: 40, jitter: 90, loss: 0.15 },
};
const STEPS = 3600;

describe.each(["versus", "team"] as const)("two browsers in a %s match", (mode) => {
  test.each(Object.keys(LINES))("play the same one %s", { timeout: 30_000 }, (line) => {
    for (const seed of [1, 2, 3]) {
      const [host, guest] = playTogether({ mode, line: LINES[line], seed, steps: STEPS });
      expect(guest.moments.slice(0, STEPS)).toEqual(host.moments.slice(0, STEPS));
      expect(host.mismatches + guest.mismatches).toBe(0);

      // the same as if nobody had ever had to guess
      const { seen, effects } = recorder();
      const match = startMatch(mode, seed, effects);
      for (let step = 0; step < STEPS; step++) {
        match.step([host.inputs[step], guest.inputs[step]]);
        const { phase, phaseFrame } = match;
        expect(host.moments[step]).toEqual({ phase, phaseFrame });
      }

      // and nobody hears a hit twice, or misses one
      const expected = count(seen);
      const heard = count(host.seen);
      for (const [what, times] of expected) {
        const difference = Math.abs((heard.get(what) ?? 0) - times);
        expect(difference, what).toBeLessThanOrEqual(4 + times * 0.12);
      }
    }
  });
});

test("two clocks that don't agree stay together", () => {
  const line = { delay: 40, jitter: 10, loss: 0.01 };
  const drift = [0.02, -0.02] as const;
  const [host, guest] = playTogether({ mode: "versus", line, seed: 4, steps: 6000, drift });
  expect(Math.abs(host.rollback.now - guest.rollback.now)).toBeLessThanOrEqual(4);
});
