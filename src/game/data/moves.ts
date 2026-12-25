import type { ImpactId } from "../effects/impacts";
import { freeze } from "../sim/state";
import type { SoundId } from "../sound";
import type { Button, Range, Triple } from "../types";

/** Something thrown, a puff of foam or a shower of it, or the air itself. */
export type ShotKind = "thrown" | "puff" | "fizz" | "gust";

/** What somebody hits with. */
export type Limb = "leftHand" | "rightHand" | "leftFoot" | "rightFoot";

/** 1 is a light hit, 2 a heavy one, 3 a special move and 4 a super move. */
export type Rank = 1 | 2 | 3 | 4;

/** How somebody is held and thrown. */
export interface Grab {
  /** How far away he can take hold, in metres from middle to middle. */
  range: number;
  /** Where he holds the other from frame to frame: how far ahead, how high, and how far tipped over, in turns. */
  path: readonly (readonly [frame: number, ahead: number, up: number, tilt: number])[];
  /** The frame in which he lets go. */
  release: number;
  /** Nobody gets out of it by grabbing back. */
  firm?: boolean;
}

/**
 * One attack. Times are in frames, 60 a second. Distances are in metres, damage in points.
 * `active` holds the frames that can hit; `reach` and `height` are where the fist, foot or gear really is.
 */
export interface Move {
  id: string;
  name: string;
  clip: string;
  rank: Rank;
  length: number;
  active: Range;
  reach: number;
  height: Range;
  damage: number;
  /** What strikes, which draws a trail through the air. Gear draws its own. */
  limbs?: readonly Limb[];
  /** How long it stops whoever it hits, and how hard it pushes him away. */
  stun: number;
  push: number;
  /** Moves him forward: from frame, to frame, metres. */
  lunge?: Triple;
  /** Frames in which anything of a higher rank can cut it short, once it has touched somebody. */
  cancel: Range;
  /** Frames in which the next press chains on, touched or not, and what it chains into. */
  chain?: Range;
  next: Partial<Record<Button, string>>;
  hitStop: number;
  sound: SoundId;
  /** Throws whoever it hits into the air this fast. */
  lift?: number;
  /** It has to be guarded ducking. */
  low?: boolean;
  /** It has to be guarded standing. */
  overhead?: boolean;
  /** He is in the air while he does it. */
  air?: boolean;
  /** From the ground, he jumps into it: this fast upwards, and this fast ahead. */
  takeoff?: Range;
  crouch?: boolean;
  /** He makes himself this small: from frame, to frame, metres. High hits go over him. */
  stoops?: Triple;
  /** Hits again and again: in these frames, and what is different about the last time. */
  beats?: readonly number[];
  last?: Partial<Move>;
  /** Hits on both sides of him. */
  around?: boolean;
  /** Nothing hurts him for this many frames. */
  safe?: number;
  breaksGuard?: boolean;
  /** A light hit doesn't interrupt it. */
  tough?: boolean;
  /** Frames in which he catches what hits him, and the move he answers with. */
  catches?: Range;
  answer?: string;
  grab?: Grab;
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

export type MoveSpec = Omit<Partial<Move>, "id" | "returnHit"> & { returnHit?: Partial<Move> };

/** A command: directions as on a number pad, drawn before the button, for somebody who faces right. */
export type Motion = "236" | "214" | "623";

/** A special move. The special button does the first by itself, the second forwards and the third ducking. */
export interface Special {
  move: string;
  motion: Motion;
  with: "punch" | "kick";
  /** What it becomes in the air. Without it, he needs the floor for it. */
  air?: string;
}
export type Specials = readonly [Special, Special, Special];

type ByButton<Id = string> = Readonly<Record<Button, Id>>;

/** Everything a fighter can do with his bare hands. */
export interface Moveset {
  /** Every attack he knows, by its name in the code. */
  moves: Readonly<Record<string, Move>>;
  stand: ByButton;
  duck: ByButton;
  air: ByButton;
  grab: string;
  specials: Specials;
  super: string;
}

interface MovesetSpec<Id extends string> {
  moves: Record<Id, MoveSpec>;
  stand: ByButton<NoInfer<Id>>;
  duck: ByButton<NoInfer<Id>>;
  air: ByButton<NoInfer<Id>>;
  grab: NoInfer<Id>;
  specials: readonly [SpecialSpec<NoInfer<Id>>, SpecialSpec<NoInfer<Id>>, SpecialSpec<NoInfer<Id>>];
  super: NoInfer<Id>;
}
type SpecialSpec<Id> = Omit<Special, "move" | "air"> & { move: Id; air?: Id };

/** The frames after a touch in which something bigger can follow. */
const CANCEL_FOR = 8;

function finish(id: string, spec: MoveSpec): Move {
  const { rate = 1, rank = 1, active = [0, 0] as const } = spec;
  const move = {
    next: {},
    hitStop: 5,
    sound: "hit",
    cancel: [active[0] + 1, active[1] + CANCEL_FOR],
    ...spec,
    id,
    rate,
    rank,
    returnHit: undefined,
  } as Move;
  if (spec.returnHit) {
    const [from, to] = spec.returnHit.active!;
    move.returnHit = {
      ...move,
      ...spec.returnHit,
      active: [Math.round(from / rate), Math.round(to / rate)],
    };
  }
  if (move.releaseAt) move.releaseAt = Math.round(move.releaseAt / rate);
  return move;
}

export const finishAll = (specs: Record<string, MoveSpec>): Record<string, Move> =>
  Object.fromEntries(Object.entries(specs).map(([id, spec]) => [id, finish(id, spec)]));

/** Checks that every button leads to a move that is there. */
export const moveset = <Id extends string>(spec: MovesetSpec<Id>): Moveset =>
  freeze({ ...spec, moves: finishAll(spec.moves) });

/** Which move is on which button. Everybody has the same buttons, and nobody the same moves. */
export const BUTTONS = {
  stand: {
    lightPunch: "light",
    heavyPunch: "heavy",
    lightKick: "kick",
    heavyKick: "bigKick",
  },
  duck: {
    lightPunch: "lowPunch",
    heavyPunch: "rise",
    lightKick: "lowKick",
    heavyKick: "sweep",
  },
  air: {
    lightPunch: "airPunch",
    heavyPunch: "airSlam",
    lightKick: "airKick",
    heavyKick: "airSide",
  },
} as const;
