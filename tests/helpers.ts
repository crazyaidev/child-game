import { pack, unpack } from "@/game/online/packets";
import { Rollback, type Moment } from "@/game/online/rollback";
import { SteadyEffects } from "@/game/online/steady-effects";
import { NO_EFFECTS, type Effects } from "@/game/sim/effects";
import { ACTIONS, askForTrance, type InputBits } from "@/game/sim/input";
import { Match, type MatchOptions } from "@/game/sim/match";
import type { Hand } from "@/game/sim/player";
import { Random } from "@/game/sim/random";

export const BAGS: readonly Hand[][] = [
  ["bare", "stick", "ropeball", "bags"],
  ["bare", "bat", "tape", "foam"],
];

/** How often somebody who mashes the keys presses each of them. */
const OFTEN: Partial<Record<string, number>> = {
  lightPunch: 0.05,
  lightKick: 0.04,
  up: 0.012,
  special: 0.015,
  throw: 0.008,
  super: 0.01,
};

/** Presses keys at random: holds them for a while, lets go, and now and then takes something else out of his bag. */
export class Masher {
  private held = 0;
  private readonly random: Random;

  /** @param asks for the technique that is on no list, about every ten seconds */
  constructor(
    seed: number,
    private readonly asks = false,
  ) {
    this.random = new Random(seed);
  }

  next(): InputBits {
    const { random } = this;
    let bits = 0;
    ACTIONS.forEach((action, i) => {
      const bit = 1 << i;
      if (this.held & bit) {
        if (random.next() < 0.06) this.held &= ~bit;
      } else if (random.next() < (OFTEN[action] ?? 0.02)) {
        this.held |= bit;
        bits |= bit << ACTIONS.length;
      }
    });
    if (random.next() < 0.004) bits |= (1 + Math.floor(random.next() * 6)) << (2 * ACTIONS.length);
    if (this.asks && random.next() < 0.0016) bits |= askForTrance;
    return bits | this.held;
  }
}

/** Everything a match wants to show, written down in order. */
export function recorder() {
  const seen: string[] = [];
  const effects = Object.fromEntries(
    Object.keys(NO_EFFECTS).map((name) => [
      name,
      (first: unknown) => {
        if (name !== "moved") seen.push(typeof first === "string" ? `${name} ${first}` : name);
      },
    ]),
  ) as unknown as Effects;
  return { seen, effects };
}

/** A connection between two browsers. */
export interface Line {
  /** Milliseconds one way, and how much more it can be. */
  delay: number;
  jitter: number;
  /** Share of the packets that never arrive. */
  loss: number;
}

interface Side {
  match: Match;
  rollback: Rollback;
  seen: string[];
  /** Where the match was after every settled step. */
  moments: Moment[];
  /** What was pressed for every step. */
  inputs: InputBits[];
  mismatches: number;
}

interface Options extends Pick<MatchOptions, "mode"> {
  line: Line;
  seed: number;
  steps: number;
  /** How much faster than a real clock each of them runs: 0.01 is one percent. */
  drift?: readonly [number, number];
}

/** Starts a match the way both browsers do. Only the host knows the technique that is on no list. */
export function startMatch(mode: MatchOptions["mode"], seed: number, effects?: Effects) {
  const random = new Random(seed);
  const gifted = [true, false];
  const match = new Match({
    mode,
    level: 1,
    fighters: ["kid", "grownup"],
    random,
    effects,
    gifted,
  });
  match.begin(BAGS);
  return match;
}

/** Lets two browsers play together, on a clock that runs as fast as the computer can. */
export function playTogether({ mode, line, seed, steps, drift = [0, 0] }: Options) {
  const sides = [0, 1].map((me): Side => {
    const { seen, effects: live } = recorder();
    const effects = new SteadyEffects(live);
    const match = startMatch(mode, seed, effects);
    const side: Side = {
      match,
      seen,
      moments: [],
      inputs: [],
      mismatches: 0,
      rollback: new Rollback({
        match,
        me,
        delay: 2,
        effects,
        onSettled: (moment) => side.moments.push(moment),
        onMismatch: () => side.mismatches++,
      }),
    };
    return side;
  });

  const luck = new Random(seed * 77 + 5);
  const mashers = [new Masher(seed * 3 + 1, true), new Masher(seed * 5 + 2, true)];
  const behind = [0, 0];
  let air: { arrives: number; to: Side; data: ArrayBuffer }[] = [];
  const done = () => sides.every(({ moments }) => moments.length >= steps);
  for (let time = 0; !done(); time += 1000 / 60) {
    if (time > steps * 100) throw new Error("The two got stuck");
    const landing = air.filter(({ arrives }) => arrives <= time);
    air = air.filter(({ arrives }) => arrives > time);
    landing.sort((a, b) => a.arrives - b.arrives);
    for (const { to, data } of landing) to.rollback.receive(unpack(data)!);

    sides.forEach(({ rollback, inputs }, me) => {
      for (behind[me] += rollback.pace * (1 + drift[me]); behind[me] >= 1; behind[me]--) {
        if (!rollback.stuck) rollback.step(mashers[me].next());
        const packet = rollback.packet(1);
        packet.inputs.forEach((bits, i) => (inputs[packet.first + i] = bits));
        if (luck.next() < line.loss) continue;
        const arrives = time + line.delay + luck.next() * line.jitter;
        air.push({ arrives, to: sides[1 - me], data: pack(packet) });
      }
    });
  }
  return sides;
}

export function count(list: readonly string[]) {
  const counts = new Map<string, number>();
  for (const item of list) counts.set(item, (counts.get(item) ?? 0) + 1);
  return counts;
}
