import { freeze } from "../sim/state";
import type { SoundId } from "../sound";
import type { Range, Triple } from "../types";

/** A robot's pose, as numbers: body, head, near and far hand (n, f), and both feet (a, c). */
export interface Pose {
  bx: number;
  by: number;
  lean: number;
  tw: number;
  roll: number;
  hp: number;
  hy: number;
  hr: number;
  sq: number;
  ax: number;
  ay: number;
  cx: number;
  cy: number;
  nx: number;
  ny: number;
  nz: number;
  fx: number;
  fy: number;
  fz: number;
}

/** A robot's attack. Times are in frames, distances in metres. */
export interface Attack {
  id: AttackId;
  /** How much he likes it, compared with his others. */
  weight: number;
  minGap: number;
  maxGap: number;
  length: number;
  damage: number;
  stun: number;
  push: number;
  /** High can be ducked, low can be jumped. */
  height: "high" | "mid" | "low";
  sound?: SoundId;
  /** When and where it hits: from frame, to frame, near, far, low, high. */
  hits: readonly (readonly [number, number, number, number, number, number])[];
  poses: readonly (readonly [frame: number, pose: Partial<Pose>])[];
  knocksDown?: boolean;
  heavy?: boolean;
  /** Light hits don't interrupt it. */
  armor?: boolean;
  /** Moves him forward: from frame, to frame, metres. */
  lunge?: Triple;
  hop?: Triple;
  /** Jumps onto the spot where the fighter is heading: from frame, to frame, height. */
  leap?: Triple;
  /** Runs across the mat: from frame, to frame, speed. */
  rush?: Triple;
  crouchHeight?: number;
  floorWaveAt?: number;
}

export type AttackId =
  "poke" | "double" | "bump" | "spring" | "low" | "jab" | "stomp" | "swing" | "slam" | "charge";
export type FoeKind = "tick" | "boing" | "clunk";

export interface Foe {
  kind: FoeKind;
  name: string;
  tip: string;
  paint: string;
  trim: string;
  led: string;
  hp: number;
  scale?: number;
  halfWidth: number;
  height: number;
  hipHeight: number;
  shoulderHeight: number;
  shoulderWidth: number;
  armLength: number;
  armRadius: number;
  legLength: number;
  legRadius: number;
  legSpacing: number;
  shoe: Triple;
  arms: "hose" | "coil";
  legs: "hose" | "coil";
  walk: number;
  likesGap: number;
  /** Shortest and longest pause between ideas. */
  pause: Range;
  reaction: number;
  guard: number;
  learning: number;
  comboLimit: number;
  /** After a hit: chance to strike back, to guard, to step away. */
  nerve: Triple;
  counters: readonly AttackId[];
  followUps: Partial<Record<AttackId, readonly AttackId[]>>;
  idle: Pose;
  brace: Partial<Pose>;
  attacks: readonly Attack[];
}

const BASE = {
  bx: 0,
  by: 0,
  lean: 0.08,
  tw: -0.55,
  roll: 0,
  hp: 0,
  hy: 0.14,
  hr: 0,
  sq: 0,
  ax: -0.055,
  ay: 0,
  cx: 0.075,
  cy: 0,
};
const TICK_IDLE: Pose = { ...BASE, nx: 0.17, ny: 0.31, nz: 0.16, fx: 0.2, fy: 0.36, fz: -0.1 };
const BOING_IDLE: Pose = { ...BASE, nx: 0.17, ny: 0.42, nz: 0.17, fx: 0.21, fy: 0.47, fz: -0.12 };
const CLUNK_IDLE: Pose = {
  ...BASE,
  lean: 0.1,
  ax: -0.09,
  cx: 0.1,
  nx: 0.2,
  ny: 0.34,
  nz: 0.27,
  fx: 0.25,
  fy: 0.42,
  fz: -0.22,
};

export const FOES: readonly Foe[] = freeze([
  {
    kind: "tick",
    name: "Tick-Tock",
    tip: "His arms are short. Hit first, then block when his eyes flash.",
    paint: "#e2553f",
    trim: "#ffdf9e",
    led: "#8df0ff",
    hp: 120,
    halfWidth: 0.15,
    height: 0.64,
    hipHeight: 0.165,
    shoulderHeight: 0.215,
    shoulderWidth: 0.145,
    armLength: 0.135,
    armRadius: 0.021,
    legLength: 0.085,
    legRadius: 0.021,
    legSpacing: 0.062,
    shoe: [0.115, 0.052, 0.082],
    arms: "hose",
    legs: "hose",
    walk: 0.38,
    likesGap: 0.62,
    pause: [22, 50],
    reaction: 12,
    guard: 0.15,
    learning: 0.24,
    comboLimit: 5,
    nerve: [0.52, 0.2, 0.16],
    counters: ["poke", "poke", "double"],
    followUps: { poke: ["poke", "double", "bump"], double: ["bump", "poke"], bump: ["poke"] },
    idle: TICK_IDLE,
    brace: { nx: 0.16, ny: 0.42, nz: 0.05, fx: 0.18, fy: 0.44, fz: -0.05, lean: -0.04, by: -0.02 },
    attacks: [
      {
        id: "poke",
        weight: 3,
        minGap: 0.2,
        maxGap: 0.5,
        length: 50,
        damage: 11,
        stun: 18,
        push: 1.0,
        height: "mid",
        hits: [[25, 30, 0.05, 0.45, 0.28, 0.52]],
        lunge: [22, 27, 0.1],
        poses: [
          [0, {}],
          [15, { nx: -0.13, ny: 0.36, nz: 0.19, lean: -0.14, tw: -1.05, bx: -0.03 }],
          [22, { nx: -0.15, ny: 0.37, nz: 0.19, lean: -0.16, tw: -1.1, bx: -0.035 }],
          [26, { nx: 0.4, ny: 0.42, nz: 0.04, lean: 0.26, tw: 0.12, bx: 0.07, cx: 0.15 }],
          [31, { nx: 0.38, ny: 0.41, nz: 0.04, lean: 0.24, tw: 0.08, bx: 0.06, cx: 0.15 }],
          [50, {}],
        ],
      },
      {
        id: "double",
        weight: 1.6,
        minGap: 0.2,
        maxGap: 0.48,
        length: 68,
        damage: 9,
        stun: 15,
        push: 0.6,
        height: "mid",
        hits: [
          [23, 27, 0.05, 0.44, 0.28, 0.52],
          [39, 43, 0.05, 0.46, 0.28, 0.52],
        ],
        lunge: [20, 40, 0.16],
        poses: [
          [0, {}],
          [14, { nx: -0.13, ny: 0.35, lean: -0.12, tw: -1.0 }],
          [20, { nx: -0.14, ny: 0.36, lean: -0.13, tw: -1.05 }],
          [24, { nx: 0.38, ny: 0.42, nz: 0.04, lean: 0.2, tw: 0.05, bx: 0.05, cx: 0.13 }],
          [
            33,
            { nx: 0.1, ny: 0.34, fx: -0.02, fy: 0.38, lean: 0.05, tw: -0.1, bx: 0.03, cx: 0.11 },
          ],
          [
            40,
            {
              fx: 0.42,
              fy: 0.44,
              fz: 0,
              nx: 0.08,
              ny: 0.32,
              lean: 0.26,
              tw: -0.95,
              bx: 0.08,
              cx: 0.15,
            },
          ],
          [
            45,
            {
              fx: 0.4,
              fy: 0.43,
              fz: 0,
              nx: 0.08,
              ny: 0.32,
              lean: 0.24,
              tw: -0.9,
              bx: 0.07,
              cx: 0.15,
            },
          ],
          [68, {}],
        ],
      },
      {
        id: "bump",
        weight: 1.3,
        minGap: 0.45,
        maxGap: 0.82,
        length: 78,
        damage: 15,
        stun: 24,
        push: 1.9,
        knocksDown: true,
        heavy: true,
        height: "mid",
        hits: [[31, 41, -0.02, 0.3, 0.04, 0.56]],
        lunge: [30, 42, 0.46],
        hop: [30, 42, 0.13],
        poses: [
          [0, {}],
          [18, { by: -0.055, lean: -0.18, sq: -0.16, nx: -0.1, ny: 0.26, fx: -0.06, fy: 0.3 }],
          [29, { by: -0.07, lean: -0.22, sq: -0.2, nx: -0.13, ny: 0.25, fx: -0.09, fy: 0.29 }],
          [
            34,
            {
              by: 0.03,
              lean: 0.5,
              sq: 0.1,
              nx: -0.08,
              ny: 0.46,
              nz: 0.24,
              fx: -0.05,
              fy: 0.48,
              fz: -0.2,
              ax: -0.12,
              ay: 0.06,
              cx: -0.02,
              cy: 0.05,
            },
          ],
          [
            42,
            {
              by: -0.04,
              lean: 0.42,
              sq: -0.1,
              nx: 0.02,
              ny: 0.4,
              nz: 0.24,
              fx: 0.05,
              fy: 0.42,
              fz: -0.2,
              cx: 0.13,
            },
          ],
          [78, {}],
        ],
      },
    ],
  },
  {
    kind: "boing",
    name: "Boing",
    tip: "Duck when he pulls his glove back high, jump when he aims low. Then rush in.",
    paint: "#239a88",
    trim: "#ffd98a",
    led: "#d6ff7a",
    hp: 150,
    halfWidth: 0.13,
    height: 0.78,
    hipHeight: 0.235,
    shoulderHeight: 0.215,
    shoulderWidth: 0.145,
    armLength: 0.15,
    armRadius: 0.02,
    legLength: 0.12,
    legRadius: 0.024,
    legSpacing: 0.06,
    shoe: [0.13, 0.05, 0.088],
    arms: "coil",
    legs: "coil",
    walk: 0.44,
    likesGap: 0.92,
    pause: [20, 46],
    reaction: 11,
    guard: 0.18,
    learning: 0.28,
    comboLimit: 5,
    nerve: [0.62, 0.18, 0.14],
    counters: ["jab", "jab", "low"],
    followUps: {
      jab: ["jab", "low", "spring"],
      low: ["jab", "spring"],
      spring: ["low", "jab"],
      stomp: ["jab", "low"],
    },
    idle: BOING_IDLE,
    brace: { nx: 0.17, ny: 0.56, nz: 0.05, fx: 0.19, fy: 0.58, fz: -0.05, lean: -0.06, by: -0.03 },
    attacks: [
      {
        id: "spring",
        weight: 3,
        minGap: 0.4,
        maxGap: 1.0,
        length: 80,
        damage: 16,
        stun: 24,
        push: 1.5,
        height: "high",
        sound: "coil",
        hits: [[33, 42, 0.08, 0.98, 0.605, 0.74]],
        poses: [
          [0, {}],
          [18, { nx: -0.17, ny: 0.56, nz: 0.17, lean: -0.14, tw: -1.1, bx: -0.03 }],
          [31, { nx: -0.21, ny: 0.58, nz: 0.17, lean: -0.18, tw: -1.18, bx: -0.05, sq: -0.06 }],
          [36, { nx: 0.9, ny: 0.67, nz: 0, lean: 0.2, tw: 0.18, bx: 0.05, cx: 0.13 }],
          [42, { nx: 0.88, ny: 0.67, nz: 0, lean: 0.2, tw: 0.18, bx: 0.05, cx: 0.13 }],
          [60, { nx: 0.36, ny: 0.46, nz: 0.1, lean: 0.12, tw: -0.2 }],
          [80, {}],
        ],
      },
      {
        id: "low",
        weight: 2.2,
        minGap: 0.35,
        maxGap: 0.86,
        length: 74,
        damage: 14,
        stun: 24,
        push: 1.0,
        height: "low",
        sound: "coil",
        hits: [[29, 37, 0.08, 0.84, 0.0, 0.17]],
        poses: [
          [0, {}],
          [16, { nx: -0.13, ny: 0.17, nz: 0.18, lean: 0.1, tw: -0.95, by: -0.06, sq: -0.05 }],
          [27, { nx: -0.16, ny: 0.15, nz: 0.18, lean: 0.06, tw: -1.05, by: -0.08, sq: -0.08 }],
          [
            32,
            { nx: 0.76, ny: 0.085, nz: 0.02, lean: 0.36, tw: 0.05, by: -0.08, bx: 0.03, cx: 0.12 },
          ],
          [
            38,
            { nx: 0.74, ny: 0.085, nz: 0.02, lean: 0.36, tw: 0.05, by: -0.08, bx: 0.03, cx: 0.12 },
          ],
          [54, { nx: 0.3, ny: 0.3, lean: 0.15, tw: -0.2 }],
          [74, {}],
        ],
      },
      {
        id: "jab",
        weight: 1.8,
        minGap: 0.15,
        maxGap: 0.46,
        length: 42,
        damage: 11,
        stun: 15,
        push: 1.3,
        height: "mid",
        hits: [[15, 20, 0.03, 0.46, 0.36, 0.6]],
        poses: [
          [0, {}],
          [9, { fx: -0.04, fy: 0.46, lean: -0.06, tw: -0.2 }],
          [13, { fx: -0.06, fy: 0.46, lean: -0.08, tw: -0.15 }],
          [16, { fx: 0.4, fy: 0.5, fz: 0, lean: 0.18, tw: -0.95, bx: 0.03 }],
          [21, { fx: 0.38, fy: 0.5, fz: 0, lean: 0.18, tw: -0.9, bx: 0.03 }],
          [42, {}],
        ],
      },
      {
        id: "stomp",
        weight: 1.3,
        minGap: 0.55,
        maxGap: 1.5,
        length: 100,
        damage: 18,
        stun: 26,
        push: 1.4,
        knocksDown: true,
        heavy: true,
        height: "mid",
        leap: [26, 58, 0.5],
        hits: [[50, 60, -0.17, 0.17, 0.0, 0.42]],
        poses: [
          [0, {}],
          [14, { by: -0.12, sq: -0.18, lean: 0.12, nx: 0.04, ny: 0.3, fx: 0.06, fy: 0.34 }],
          [25, { by: -0.14, sq: -0.22, lean: 0.16, nx: -0.02, ny: 0.26, fx: 0.0, fy: 0.3 }],
          [
            32,
            {
              by: 0.05,
              sq: 0.14,
              lean: 0.12,
              nx: 0.1,
              ny: 0.78,
              nz: 0.22,
              fx: 0.12,
              fy: 0.82,
              fz: -0.2,
              ax: -0.03,
              cx: 0.03,
            },
          ],
          [
            52,
            {
              by: 0.02,
              sq: 0.05,
              lean: 0.05,
              nx: 0.12,
              ny: 0.7,
              nz: 0.26,
              fx: 0.14,
              fy: 0.74,
              fz: -0.24,
              ax: -0.04,
              cx: 0.04,
            },
          ],
          [
            60,
            {
              by: -0.14,
              sq: -0.24,
              lean: 0.18,
              nx: 0.14,
              ny: 0.26,
              nz: 0.22,
              fx: 0.16,
              fy: 0.3,
              fz: -0.18,
            },
          ],
          [76, { by: -0.02, sq: 0.05, lean: 0.1 }],
          [100, {}],
        ],
      },
    ],
  },
  {
    kind: "clunk",
    name: "Big Clunk",
    tip: "Jump his floor wave and hit him while he is bent over. Light hits won’t stop his big swings.",
    paint: "#3d4f94",
    trim: "#e9b04a",
    led: "#ffd36b",
    hp: 172,
    halfWidth: 0.27,
    height: 0.88,
    scale: 1.26,
    hipHeight: 0.2,
    shoulderHeight: 0.285,
    shoulderWidth: 0.235,
    armLength: 0.145,
    armRadius: 0.036,
    legLength: 0.1,
    legRadius: 0.042,
    legSpacing: 0.095,
    shoe: [0.16, 0.07, 0.125],
    arms: "hose",
    legs: "hose",
    walk: 0.33,
    likesGap: 0.8,
    pause: [16, 38],
    reaction: 9,
    guard: 0.24,
    learning: 0.32,
    comboLimit: 5,
    nerve: [0.72, 0.18, 0.06],
    counters: ["jab", "jab", "swing", "slam"],
    followUps: {
      jab: ["jab", "swing", "slam"],
      swing: ["jab", "slam"],
      slam: ["swing", "jab"],
      charge: ["jab"],
    },
    idle: CLUNK_IDLE,
    brace: { nx: 0.2, ny: 0.52, nz: 0.09, fx: 0.22, fy: 0.54, fz: -0.08, lean: -0.05, by: -0.02 },
    attacks: [
      {
        id: "jab",
        weight: 2.2,
        minGap: 0.2,
        maxGap: 0.62,
        length: 50,
        damage: 10,
        stun: 18,
        push: 1.4,
        height: "mid",
        hits: [[19, 24, 0.05, 0.58, 0.34, 0.66]],
        lunge: [16, 21, 0.08],
        poses: [
          [0, {}],
          [11, { fx: -0.04, fy: 0.44, lean: -0.05, tw: -0.2 }],
          [17, { fx: -0.06, fy: 0.45, lean: -0.08, tw: -0.15 }],
          [20, { fx: 0.44, fy: 0.44, fz: 0, lean: 0.2, tw: -1.0, bx: 0.05, cx: 0.16 }],
          [25, { fx: 0.42, fy: 0.44, fz: 0, lean: 0.2, tw: -0.95, bx: 0.05, cx: 0.16 }],
          [50, {}],
        ],
      },
      {
        id: "swing",
        weight: 2.2,
        minGap: 0.2,
        maxGap: 0.7,
        length: 80,
        damage: 16,
        stun: 28,
        push: 2.1,
        heavy: true,
        armor: true,
        height: "high",
        sound: "big",
        hits: [[34, 41, 0.0, 0.68, 0.6, 0.92]],
        lunge: [30, 38, 0.14],
        poses: [
          [0, {}],
          [20, { nx: -0.2, ny: 0.6, nz: 0.34, lean: -0.1, tw: -1.15, bx: -0.03 }],
          [31, { nx: -0.24, ny: 0.62, nz: 0.34, lean: -0.13, tw: -1.25, bx: -0.04 }],
          [36, { nx: 0.36, ny: 0.6, nz: 0.06, lean: 0.18, tw: 0.25, bx: 0.07, cx: 0.17 }],
          [42, { nx: 0.28, ny: 0.56, nz: -0.18, lean: 0.22, tw: 0.75, bx: 0.07, cx: 0.17 }],
          [58, { nx: 0.26, ny: 0.42, nz: 0.05, lean: 0.18, tw: 0.2 }],
          [80, {}],
        ],
      },
      {
        id: "slam",
        weight: 2.0,
        minGap: 0.2,
        maxGap: 1.35,
        length: 112,
        damage: 19,
        stun: 28,
        push: 1.6,
        knocksDown: true,
        heavy: true,
        armor: true,
        height: "mid",
        floorWaveAt: 51,
        hits: [[47, 53, 0.0, 0.6, 0.0, 0.66]],
        poses: [
          [0, {}],
          [
            24,
            {
              nx: 0.03,
              ny: 0.8,
              nz: 0.13,
              fx: 0.05,
              fy: 0.81,
              fz: -0.13,
              lean: -0.2,
              tw: -0.35,
              by: 0.03,
              hp: -0.2,
            },
          ],
          [
            43,
            {
              nx: -0.02,
              ny: 0.82,
              nz: 0.13,
              fx: 0.0,
              fy: 0.83,
              fz: -0.13,
              lean: -0.27,
              tw: -0.3,
              by: 0.04,
              hp: -0.25,
            },
          ],
          [
            50,
            {
              nx: 0.38,
              ny: 0.09,
              nz: 0.11,
              fx: 0.4,
              fy: 0.09,
              fz: -0.11,
              lean: 0.62,
              tw: -0.1,
              by: -0.05,
              bx: 0.05,
              cx: 0.17,
              sq: -0.06,
            },
          ],
          [
            84,
            {
              nx: 0.38,
              ny: 0.09,
              nz: 0.11,
              fx: 0.4,
              fy: 0.09,
              fz: -0.11,
              lean: 0.6,
              tw: -0.1,
              by: -0.05,
              bx: 0.05,
              cx: 0.17,
            },
          ],
          [112, {}],
        ],
      },
      {
        id: "charge",
        weight: 1.6,
        minGap: 0.75,
        maxGap: 2.1,
        length: 128,
        damage: 16,
        stun: 26,
        push: 2.6,
        knocksDown: true,
        heavy: true,
        armor: true,
        crouchHeight: 0.52,
        height: "mid",
        rush: [42, 96, 2.0],
        hits: [[42, 96, -0.05, 0.32, 0.06, 0.5]],
        poses: [
          [0, {}],
          [
            22,
            { lean: -0.18, by: -0.05, nx: 0.0, ny: 0.4, fx: 0.05, fy: 0.46, bx: -0.05, sq: -0.06 },
          ],
          [
            40,
            { lean: -0.24, by: -0.07, nx: -0.05, ny: 0.38, fx: 0.0, fy: 0.44, bx: -0.07, sq: -0.1 },
          ],
          [
            46,
            {
              lean: 0.95,
              by: -0.09,
              bx: 0.04,
              nx: 0.22,
              ny: 0.26,
              nz: 0.2,
              fx: 0.26,
              fy: 0.28,
              fz: -0.16,
              hp: -0.5,
            },
          ],
          [
            96,
            {
              lean: 0.95,
              by: -0.09,
              bx: 0.04,
              nx: 0.22,
              ny: 0.26,
              nz: 0.2,
              fx: 0.26,
              fy: 0.28,
              fz: -0.16,
              hp: -0.5,
            },
          ],
          [108, { lean: 0.2, by: -0.05 }],
          [128, {}],
        ],
      },
    ],
  },
]);
