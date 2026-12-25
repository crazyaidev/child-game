import type { Range, Triple } from "../types";
import type { SoundId } from "../sound";
import type { ImpactId } from "../effects/impacts";
import { freeze } from "../sim/state";

export type AttackKey = "punch" | "kick";
export type ShotKind = "balloon" | "bubble" | "fizz";

/**
 * One attack. Times are in frames, 60 a second. Distances are in metres, damage in points.
 * `active` holds the frames that can hit; `reach` and `height` are where the fist, foot or gear really is.
 */
export interface Move {
  id: MoveId;
  name: string;
  clip: string;
  length: number;
  active: Range;
  reach: number;
  height: Range;
  damage: number;
  stun: number;
  push: number;
  /** Moves him forward: from frame, to frame, metres. */
  lunge?: Triple;
  /** Frames in which the next press chains on, and what it chains into. */
  chain?: Range;
  next: Partial<Record<AttackKey, MoveId>>;
  hitStop: number;
  sound: SoundId;
  /** Throws the robot into the air this fast. */
  lift?: number;
  heavy?: boolean;
  /** A comic word on impact. `true` picks one of the usual four. */
  word?: string | boolean;
  low?: boolean;
  air?: boolean;
  crouch?: boolean;
  super?: boolean;
  repeatsEvery?: number;
  breaksGuard?: boolean;
  /** Light hits don't interrupt it. */
  tough?: boolean;
  /** Pushes a robot back even when its armor holds. */
  shoves?: boolean;
  effect?: ImpactId;
  usesGear?: boolean;
  /** How fast the animation plays. */
  rate: number;
  /** Gear on a cord: leaves the hand, is all the way out, starts back, is home. */
  cord?: readonly [number, number, number, number];
  cordLength?: number;
  cordSlope?: number;
  /** A second hit on the way back. */
  returnHit?: Move;
  /** Something that leaves his hand at frame `releaseAt`. */
  shot?: ShotKind;
  releaseAt?: number;
  releaseFrom?: Range;
  flat?: boolean;
  down?: boolean;
  /** Frames a robot stays soaked, and moves in slow motion. */
  soak?: number;
}

type MoveSpec = Omit<Partial<Move>, "id" | "next" | "returnHit"> & {
  next?: Partial<Record<AttackKey, string>>;
  returnHit?: Partial<Move>;
};

/* ---------------- bare hands ---------------- */

const BARE = {
  jab: {
    name: "Jab",
    clip: "Jab",
    length: 18,
    active: [4, 8],
    reach: 0.34,
    height: [0.4, 0.58],
    damage: 4,
    stun: 17,
    push: 0.5,
    lunge: [1, 6, 0.05],
    chain: [7, 18],
    next: { punch: "cross", kick: "kick" },
    hitStop: 4,
    sound: "hit",
  },
  cross: {
    name: "Cross",
    clip: "Cross",
    length: 22,
    active: [6, 10],
    reach: 0.34,
    height: [0.4, 0.58],
    damage: 5,
    stun: 20,
    push: 0.6,
    lunge: [1, 8, 0.08],
    chain: [10, 22],
    next: { punch: "upper", kick: "kick" },
    hitStop: 5,
    sound: "hit",
  },
  upper: {
    name: "Uppercut",
    clip: "Uppercut",
    length: 33,
    active: [7, 14],
    reach: 0.3,
    height: [0.25, 0.85],
    damage: 9,
    stun: 30,
    push: 0.7,
    lift: 2.7,
    lunge: [3, 11, 0.15],
    heavy: true,
    hitStop: 9,
    sound: "heavy",
    word: true,
  },
  kick: {
    name: "Front kick",
    clip: "Kick",
    length: 28,
    active: [7, 12],
    reach: 0.36,
    height: [0.16, 0.44],
    damage: 7,
    stun: 22,
    push: 1.0,
    lunge: [1, 8, 0.07],
    chain: [11, 27],
    next: { kick: "spin", punch: "jab" },
    hitStop: 6,
    sound: "hit",
  },
  spin: {
    name: "Spin kick",
    clip: "SpinKick",
    length: 40,
    active: [13, 20],
    reach: 0.37,
    height: [0.14, 0.52],
    damage: 11,
    stun: 30,
    push: 2.3,
    lift: 1.5,
    lunge: [4, 15, 0.2],
    heavy: true,
    hitStop: 10,
    sound: "heavy",
    word: true,
  },
  sweep: {
    name: "Leg sweep",
    clip: "Sweep",
    length: 32,
    active: [8, 16],
    reach: 0.36,
    height: [0, 0.17],
    damage: 6,
    stun: 26,
    push: 0.5,
    lift: 1.15,
    lunge: [2, 10, 0.07],
    low: true,
    hitStop: 6,
    sound: "hit",
  },
  low: {
    name: "Low punch",
    clip: "LowJab",
    length: 18,
    active: [5, 9],
    reach: 0.35,
    height: [0.3, 0.46],
    damage: 3,
    stun: 16,
    push: 0.45,
    lunge: [1, 6, 0.03],
    chain: [8, 18],
    next: { punch: "low", kick: "sweep" },
    hitStop: 4,
    sound: "hit",
  },
  fly: {
    name: "Flying kick",
    clip: "AirKick",
    length: 99,
    active: [5, 99],
    reach: 0.37,
    height: [0.08, 0.38],
    damage: 9,
    stun: 27,
    push: 1.5,
    air: true,
    hitStop: 8,
    sound: "heavy",
    word: true,
  },
  hammer: {
    name: "Hammer fists",
    clip: "AirPunch",
    length: 99,
    active: [7, 20],
    reach: 0.3,
    height: [0.14, 0.62],
    damage: 8,
    stun: 28,
    push: 0.8,
    air: true,
    hitStop: 8,
    sound: "heavy",
    word: true,
  },
  whirl: {
    name: "Bear whirl",
    clip: "Whirl",
    length: 84,
    active: [16, 62],
    repeatsEvery: 9,
    reach: 0.36,
    height: [0.05, 0.75],
    damage: 5,
    stun: 24,
    push: 0.45,
    lunge: [14, 60, 0.45],
    super: true,
    hitStop: 3,
    sound: "hit",
  },
} satisfies Record<string, MoveSpec>;

/* ---------------- swings: the shapes that gear moves are built from ---------------- */

const SWINGS = {
  SwingA: { length: 30, active: [10, 14], lunge: [4, 12, 0.1], chain: [15, 30] },
  SwingB: { length: 30, active: [8, 12], lunge: [3, 10, 0.08], chain: [13, 30] },
  Smash: { length: 40, active: [14, 19], lunge: [8, 16, 0.14], chain: [23, 40] },
  Poke: { length: 28, active: [8, 13], lunge: [4, 10, 0.12], chain: [15, 28] },
  LowSwing: {
    length: 26,
    active: [8, 12],
    lunge: [3, 9, 0.05],
    chain: [14, 26],
    low: true,
    crouch: true,
    lift: 1.1,
    stun: 26,
  },
  AirSmash: { length: 99, active: [6, 16], air: true, stun: 28, hitStop: 8 },
  Cast: { length: 36, active: [11, 17], chain: [25, 36] },
  LowCast: {
    length: 36,
    active: [11, 17],
    chain: [25, 36],
    low: true,
    crouch: true,
    lift: 1.15,
    stun: 26,
  },
  Throw: { length: 32, active: [13, 13], chain: [19, 32] },
  Blow: { length: 36, active: [18, 18], chain: [25, 36] },
} satisfies Record<string, MoveSpec>;

/** Fits a swing to a piece of gear. `rate` speeds the animation and all of its timings up or down. */
function swing(name: string, clip: keyof typeof SWINGS, own: MoveSpec = {}, rate = 1): MoveSpec {
  const base: MoveSpec & { length: number; active: Range } = SWINGS[clip];
  const quicken = (frames: Range): Range => [
    Math.round(frames[0] / rate),
    Math.round(frames[1] / rate),
  ];
  return {
    hitStop: 5,
    sound: "hit",
    damage: 0,
    stun: 20,
    push: 0.8,
    reach: 0.45,
    height: [0.2, 0.7],
    next: {},
    ...base,
    name,
    clip,
    rate,
    usesGear: true,
    length: base.air ? 99 : Math.round(base.length / rate),
    active: quicken(base.active),
    ...(base.lunge && {
      lunge: [...quicken([base.lunge[0], base.lunge[1]]), base.lunge[2]] as const,
    }),
    ...(base.chain && { chain: quicken(base.chain) }),
    ...own,
  };
}

/** The same follow-up on punch, and a kick on kick. */
const then = (punch: string) => ({ punch, kick: "kick" });

/** What every hit with a piece of gear has in common. */
const FAMILY = {
  pillow: { sound: "fluff", effect: "feather", shoves: true },
  noodle: { sound: "bop" },
  hammer: { sound: "squeak", breaksGuard: true, heavy: true, tough: true, word: "SQUEAK!" },
  yoyo: { sound: "clack", cord: [8, 15, 18, 26], cordLength: 0.66 },
  water: { sound: "splash", effect: "drop", word: "SPLASH!", soak: 210 },
  bubble: { sound: "pop", effect: "soap" },
  pan: { sound: "clang", effect: "ring", shoves: true },
  bat: { sound: "knock" },
  sledge: { sound: "thud", breaksGuard: true, heavy: true, tough: true, word: "CRUNCH!" },
  tape: { sound: "snap", cord: [8, 15, 18, 26], cordLength: 0.66 },
  paint: { sound: "splat", effect: "paint", word: "SPLAT!", soak: 210 },
  foam: { sound: "pff", effect: "foam" },
} satisfies Record<string, MoveSpec>;

const GEAR = {
  pillow1: swing("Pillow swing", "SwingA", {
    ...FAMILY.pillow,
    reach: 0.48,
    height: [0.26, 0.68],
    damage: 7,
    stun: 24,
    push: 1.1,
    next: then("pillow2"),
  }),
  pillow2: swing("Pillow backhand", "SwingB", {
    ...FAMILY.pillow,
    reach: 0.48,
    height: [0.26, 0.66],
    damage: 7,
    stun: 26,
    push: 1.1,
    next: then("pillow3"),
  }),
  pillow3: swing("Pillow wallop", "Smash", {
    ...FAMILY.pillow,
    sound: "flump",
    reach: 0.46,
    height: [0.1, 0.85],
    damage: 14,
    stun: 30,
    push: 2.5,
    lift: 1.8,
    heavy: true,
    hitStop: 9,
    word: "FLUMP!",
  }),
  pillowLow: swing("Low pillow", "LowSwing", {
    ...FAMILY.pillow,
    reach: 0.46,
    height: [0, 0.3],
    damage: 6,
    next: then("pillow1"),
  }),
  pillowAir: swing("Pillow drop", "AirSmash", {
    ...FAMILY.pillow,
    sound: "flump",
    reach: 0.44,
    height: [-0.02, 0.66],
    damage: 10,
    push: 1.6,
    word: "FLUMP!",
  }),
  noodle1: swing(
    "Noodle swish",
    "SwingA",
    {
      ...FAMILY.noodle,
      reach: 0.67,
      height: [0.28, 0.68],
      damage: 4,
      stun: 18,
      push: 0.8,
      next: then("noodle2"),
    },
    1.3,
  ),
  noodle2: swing(
    "Noodle swat",
    "SwingB",
    {
      ...FAMILY.noodle,
      reach: 0.67,
      height: [0.28, 0.66],
      damage: 4,
      stun: 19,
      push: 0.8,
      next: then("noodle3"),
    },
    1.3,
  ),
  noodle3: swing(
    "Noodle poke",
    "Poke",
    {
      ...FAMILY.noodle,
      sound: "heavy",
      reach: 0.77,
      height: [0.3, 0.6],
      damage: 7,
      stun: 24,
      push: 2.0,
      hitStop: 7,
      word: "BOING!",
      next: then("noodle1"),
    },
    1.1,
  ),
  noodleLow: swing(
    "Low swish",
    "LowSwing",
    { ...FAMILY.noodle, reach: 0.65, height: [0, 0.28], damage: 5, next: then("noodle1") },
    1.15,
  ),
  noodleAir: swing("Noodle whack", "AirSmash", {
    ...FAMILY.noodle,
    sound: "heavy",
    reach: 0.61,
    height: [-0.05, 0.66],
    damage: 8,
    push: 1.2,
    word: "BOING!",
  }),
  hammer1: swing(
    "Hammer bonk",
    "Smash",
    {
      ...FAMILY.hammer,
      reach: 0.51,
      height: [0, 0.85],
      damage: 16,
      stun: 38,
      push: 0.7,
      hitStop: 12,
      next: then("hammer2"),
    },
    1.1,
  ),
  hammer2: swing(
    "Hammer launch",
    "SwingB",
    {
      ...FAMILY.hammer,
      reach: 0.5,
      height: [0.2, 0.72],
      damage: 11,
      stun: 30,
      push: 0.9,
      lift: 2.5,
      hitStop: 9,
      word: false,
    },
    0.95,
  ),
  hammerLow: swing(
    "Low bonk",
    "LowSwing",
    { ...FAMILY.hammer, reach: 0.49, height: [0, 0.3], damage: 9, word: false },
    0.95,
  ),
  hammerAir: swing("Flying bonk", "AirSmash", {
    ...FAMILY.hammer,
    reach: 0.47,
    height: [-0.05, 0.7],
    damage: 13,
    push: 1.0,
    hitStop: 11,
  }),
  yoyo1: swing(
    "Yo-yo cast",
    "Cast",
    {
      ...FAMILY.yoyo,
      height: [0.36, 0.58],
      damage: 6,
      stun: 20,
      push: 0.35,
      next: then("yoyo1"),
      returnHit: { active: [19, 25], damage: 4, stun: 24, push: -1.6 },
    },
    1.15,
  ),
  yoyoLow: swing(
    "Yo-yo trip",
    "LowCast",
    { ...FAMILY.yoyo, height: [0.02, 0.28], damage: 6, push: -0.5, next: then("yoyo1") },
    1.15,
  ),
  yoyoAir: swing("Yo-yo dive", "AirSmash", {
    ...FAMILY.yoyo,
    cord: [5, 10, 14, 22],
    cordLength: 0.52,
    cordSlope: -0.75,
    active: [6, 14],
    height: [-0.42, 0.4],
    damage: 9,
    push: 0.9,
    word: "ZING!",
  }),
  splash1: swing(
    "Water balloon",
    "Throw",
    {
      ...FAMILY.water,
      shot: "balloon",
      releaseAt: 13,
      releaseFrom: [0.18, 0.64],
      damage: 10,
      stun: 20,
      push: 0.9,
      next: { kick: "kick" },
    },
    1.2,
  ),
  splashLow: swing("Skidding balloon", "LowSwing", {
    ...FAMILY.water,
    shot: "balloon",
    releaseAt: 10,
    releaseFrom: [0.3, 0.13],
    flat: true,
    damage: 8,
    push: 0.6,
  }),
  splashAir: swing("Water drop", "AirSmash", {
    ...FAMILY.water,
    shot: "balloon",
    releaseAt: 8,
    releaseFrom: [0.26, 0.38],
    down: true,
    damage: 10,
    push: 0.6,
  }),
  bubble1: swing(
    "Big bubble",
    "Blow",
    {
      ...FAMILY.bubble,
      shot: "bubble",
      releaseAt: 18,
      releaseFrom: [0.26, 0.52],
      damage: 2,
      stun: 18,
      push: 0.2,
      next: then("bubble1"),
    },
    1.35,
  ),
  bubbleLow: swing("Soapy sweep", "LowSwing", {
    ...FAMILY.bubble,
    reach: 0.44,
    height: [0, 0.28],
    damage: 6,
    next: then("bubble1"),
  }),
  bubbleAir: swing("Bubble shower", "AirSmash", {
    ...FAMILY.bubble,
    shot: "fizz",
    releaseAt: 8,
    releaseFrom: [0.24, 0.42],
    damage: 4,
    stun: 20,
    push: 0.5,
  }),
  wandBop: swing(
    "Wand tap",
    "SwingA",
    {
      sound: "hit",
      reach: 0.45,
      height: [0.28, 0.66],
      damage: 5,
      stun: 18,
      push: 0.5,
      next: then("wandBop"),
    },
    1.35,
  ),

  // the grown-up's gear: same timing as the toys, heavier sounds
  pan1: swing("Pan swing", "SwingA", {
    ...FAMILY.pan,
    reach: 0.5,
    height: [0.26, 0.68],
    damage: 7,
    stun: 24,
    push: 1.1,
    next: then("pan2"),
  }),
  pan2: swing("Pan backhand", "SwingB", {
    ...FAMILY.pan,
    reach: 0.5,
    height: [0.26, 0.66],
    damage: 7,
    stun: 26,
    push: 1.1,
    next: then("pan3"),
  }),
  pan3: swing("Pan slam", "Smash", {
    ...FAMILY.pan,
    sound: "gong",
    reach: 0.48,
    height: [0.1, 0.85],
    damage: 14,
    stun: 30,
    push: 2.5,
    lift: 1.8,
    heavy: true,
    hitStop: 9,
    word: "CLANG!",
  }),
  panLow: swing("Low pan", "LowSwing", {
    ...FAMILY.pan,
    reach: 0.48,
    height: [0, 0.3],
    damage: 6,
    next: then("pan1"),
  }),
  panAir: swing("Pan drop", "AirSmash", {
    ...FAMILY.pan,
    sound: "gong",
    reach: 0.45,
    height: [-0.02, 0.66],
    damage: 10,
    push: 1.6,
    word: "CLANG!",
  }),
  bat1: swing(
    "Bat swing",
    "SwingA",
    {
      ...FAMILY.bat,
      reach: 0.64,
      height: [0.28, 0.68],
      damage: 5,
      stun: 19,
      push: 0.8,
      next: then("bat2"),
    },
    1.2,
  ),
  bat2: swing(
    "Bat backhand",
    "SwingB",
    {
      ...FAMILY.bat,
      reach: 0.64,
      height: [0.28, 0.66],
      damage: 5,
      stun: 21,
      push: 0.8,
      next: then("bat3"),
    },
    1.2,
  ),
  bat3: swing(
    "Home run",
    "SwingA",
    {
      ...FAMILY.bat,
      sound: "crack2",
      reach: 0.64,
      height: [0.28, 0.7],
      damage: 9,
      stun: 26,
      push: 2.1,
      hitStop: 9,
      word: "HOME RUN!",
      next: then("bat1"),
    },
    1,
  ),
  batLow: swing(
    "Ground ball",
    "LowSwing",
    { ...FAMILY.bat, reach: 0.62, height: [0, 0.28], damage: 5, next: then("bat1") },
    1.1,
  ),
  batAir: swing("Fly ball", "AirSmash", {
    ...FAMILY.bat,
    sound: "crack2",
    reach: 0.59,
    height: [-0.05, 0.66],
    damage: 8,
    push: 1.2,
    word: "KNOCK!",
  }),
  sledge1: swing(
    "Hammer blow",
    "Smash",
    {
      ...FAMILY.sledge,
      reach: 0.52,
      height: [0, 0.85],
      damage: 16,
      stun: 38,
      push: 0.7,
      hitStop: 12,
      next: then("sledge2"),
    },
    1.1,
  ),
  sledge2: swing(
    "Hammer launch",
    "SwingB",
    {
      ...FAMILY.sledge,
      reach: 0.51,
      height: [0.2, 0.72],
      damage: 11,
      stun: 30,
      push: 0.9,
      lift: 2.5,
      hitStop: 9,
      word: false,
    },
    0.95,
  ),
  sledgeLow: swing(
    "Ankle hammer",
    "LowSwing",
    { ...FAMILY.sledge, reach: 0.5, height: [0, 0.3], damage: 9, word: false },
    0.95,
  ),
  sledgeAir: swing("Falling hammer", "AirSmash", {
    ...FAMILY.sledge,
    reach: 0.48,
    height: [-0.05, 0.7],
    damage: 13,
    push: 1.0,
    hitStop: 11,
  }),
  tape1: swing(
    "Tape shot",
    "Cast",
    {
      ...FAMILY.tape,
      height: [0.36, 0.6],
      damage: 6,
      stun: 20,
      push: 0.35,
      next: then("tape1"),
      returnHit: { active: [19, 25], damage: 4, stun: 24, push: -1.6 },
    },
    1.15,
  ),
  tapeLow: swing(
    "Tape trip",
    "LowCast",
    { ...FAMILY.tape, height: [0.02, 0.32], damage: 6, push: -0.5, next: then("tape1") },
    1.15,
  ),
  tapeAir: swing("Tape dive", "AirSmash", {
    ...FAMILY.tape,
    cord: [5, 10, 14, 22],
    cordLength: 0.52,
    cordSlope: -0.75,
    active: [6, 14],
    height: [-0.42, 0.4],
    damage: 9,
    push: 0.9,
    word: "SNAP!",
  }),
  paint1: swing(
    "Paint can",
    "Throw",
    {
      ...FAMILY.paint,
      shot: "balloon",
      releaseAt: 13,
      releaseFrom: [0.2, 0.7],
      damage: 10,
      stun: 20,
      push: 0.9,
      next: { kick: "kick" },
    },
    1.2,
  ),
  paintLow: swing("Rolling can", "LowSwing", {
    ...FAMILY.paint,
    shot: "balloon",
    releaseAt: 10,
    releaseFrom: [0.3, 0.15],
    flat: true,
    damage: 8,
    push: 0.6,
  }),
  paintAir: swing("Paint drop", "AirSmash", {
    ...FAMILY.paint,
    shot: "balloon",
    releaseAt: 8,
    releaseFrom: [0.27, 0.42],
    down: true,
    damage: 10,
    push: 0.6,
  }),
  foam1: swing(
    "Foam blast",
    "Blow",
    {
      ...FAMILY.foam,
      shot: "bubble",
      releaseAt: 18,
      releaseFrom: [0.29, 0.56],
      damage: 2,
      stun: 18,
      push: 0.2,
      next: then("foam1"),
    },
    1.35,
  ),
  foamLow: swing("Bottle sweep", "LowSwing", {
    ...FAMILY.foam,
    sound: "clank",
    effect: undefined,
    reach: 0.44,
    height: [0, 0.28],
    damage: 6,
    next: then("foam1"),
  }),
  foamAir: swing("Foam shower", "AirSmash", {
    ...FAMILY.foam,
    shot: "fizz",
    releaseAt: 8,
    releaseFrom: [0.27, 0.46],
    damage: 4,
    stun: 20,
    push: 0.5,
  }),
  foamBonk: swing(
    "Bottle bonk",
    "SwingA",
    {
      sound: "clank",
      reach: 0.45,
      height: [0.28, 0.66],
      damage: 5,
      stun: 18,
      push: 0.5,
      next: then("foamBonk"),
    },
    1.35,
  ),
} satisfies Record<string, MoveSpec>;

export type MoveId = keyof typeof BARE | keyof typeof GEAR;

function finish(id: MoveId, spec: MoveSpec): Move {
  const rate = spec.rate ?? 1;
  const move = { next: {}, ...spec, id, rate, returnHit: undefined } as Move;
  if (spec.returnHit) {
    const [from, to] = spec.returnHit.active!;
    move.returnHit = {
      ...move,
      ...spec.returnHit,
      active: [Math.round(from / rate), Math.round(to / rate)],
    };
  }
  if (move.releaseAt) move.releaseAt = Math.round(move.releaseAt / rate);
  if (id === "sweep" || id === "low") move.crouch = true;
  return move;
}

export const MOVES = freeze(
  Object.fromEntries(
    Object.entries({ ...BARE, ...GEAR }).map(([id, spec]) => [id, finish(id as MoveId, spec)]),
  ) as Record<MoveId, Move>,
);

/** The grown-up's bare-handed moves reach as far as his arms and legs really do. */
const LONGER: Partial<Record<MoveId, Partial<Move>>> = {
  jab: { reach: 0.4 },
  cross: { reach: 0.4 },
  upper: { reach: 0.34, height: [0.28, 0.88] },
  kick: { reach: 0.42, height: [0.2, 0.5] },
  spin: { reach: 0.4, height: [0.17, 0.55] },
  sweep: { reach: 0.41 },
  low: { reach: 0.41, height: [0.3, 0.48] },
  fly: { reach: 0.42, height: [0.14, 0.45] },
  hammer: { reach: 0.34, height: [0.18, 0.68] },
  whirl: { name: "Whirlwind", reach: 0.39, height: [0.05, 0.78] },
};
export const GROWNUP_MOVES = freeze(
  Object.fromEntries(
    Object.entries(LONGER).map(([id, own]) => [id, { ...MOVES[id as MoveId], ...own }]),
  ) as Partial<Record<MoveId, Move>>,
);
