import type { ImpactId } from "../effects/impacts";
import type { SoundId } from "../sound";
import type { FighterId, GearId } from "../types";
import type { MoveId } from "./moves";

export interface Gear {
  owner: FighterId;
  name: string;
  price: number;
  about: string;
  /** Power, reach and speed, out of five, as the shop shows them. */
  ratings: readonly [number, number, number];
  /** The bare-handed moves it takes the place of. */
  replaces: Partial<Record<MoveId, MoveId>>;
  /** The same, when he has none left to throw. */
  empty?: Partial<Record<MoveId, MoveId>>;
  /** Its second button, for toy fights between two players: what it does instead of kicking. */
  heavy?: Partial<Record<MoveId, MoveId>>;
  /** Reach of the super move while he holds it. */
  whirlReach: number;
  length?: number;
  effect?: ImpactId;
  sound?: SoundId;
  /** It hits from far away, so robots come closer. */
  longRange?: boolean;
  thrown?: boolean;
  ammo?: number;
  refillFrames?: number;
}

/** Kicks become swings, so in a toy fight every hit is made with a toy. */
const heavySwing = (kick: MoveId, sweep: MoveId, fly: MoveId): Gear["heavy"] => ({
  kick,
  spin: kick,
  sweep,
  fly,
});

export const GEAR: Record<GearId, Gear> = {
  pillow: {
    owner: "kid",
    name: "Pillow",
    price: 100,
    about: "Wide, soft wallops that shove robots right across the mat.",
    ratings: [3, 2, 3],
    replaces: { jab: "pillow1", low: "pillowLow", hammer: "pillowAir" },
    heavy: heavySwing("pillow3", "pillowLow", "pillowAir"),
    whirlReach: 0.47,
    length: 0.24,
    effect: "feather",
    sound: "fluff",
  },
  noodle: {
    owner: "kid",
    name: "Pool noodle",
    price: 180,
    about: "Light, quick and long. Keep them at arm’s length and then some.",
    ratings: [2, 4, 5],
    replaces: { jab: "noodle1", low: "noodleLow", hammer: "noodleAir" },
    heavy: heavySwing("noodle3", "noodleLow", "noodleAir"),
    whirlReach: 0.62,
    length: 0.44,
    sound: "bop",
  },
  hammer: {
    owner: "kid",
    name: "Squeaky hammer",
    price: 300,
    about: "Slow, but light hits can’t stop it, and one bonk pops a guard wide open.",
    ratings: [5, 2, 1],
    replaces: { jab: "hammer1", low: "hammerLow", hammer: "hammerAir" },
    heavy: heavySwing("hammer2", "hammerLow", "hammerAir"),
    whirlReach: 0.49,
    length: 0.235,
    sound: "squeak",
  },
  yoyo: {
    owner: "kid",
    name: "Yo-yo",
    price: 420,
    about: "Hits on the way out, hits on the way back, and pulls robots in.",
    ratings: [3, 5, 3],
    replaces: { jab: "yoyo1", low: "yoyoLow", hammer: "yoyoAir" },
    whirlReach: 0.6,
    longRange: true,
    sound: "clack",
  },
  balloon: {
    owner: "kid",
    name: "Water balloons",
    price: 540,
    about: "Lob them from across the room. A soaked robot moves in slow motion.",
    ratings: [4, 5, 2],
    ammo: 4,
    refillFrames: 190,
    replaces: { jab: "splash1", low: "splashLow", hammer: "splashAir" },
    heavy: heavySwing("splashLow", "splashLow", "splashAir"),
    empty: {},
    whirlReach: 0.38,
    longRange: true,
    thrown: true,
  },
  bubble: {
    owner: "kid",
    name: "Bubble wand",
    price: 700,
    about: "Traps a robot in a big bubble. Land a free combo, then burst it.",
    ratings: [4, 4, 2],
    ammo: 3,
    refillFrames: 190,
    replaces: { jab: "bubble1", low: "bubbleLow", hammer: "bubbleAir" },
    heavy: heavySwing("wandBop", "bubbleLow", "bubbleAir"),
    empty: { jab: "wandBop", low: "bubbleLow" },
    whirlReach: 0.43,
    longRange: true,
    length: 0.17,
    effect: "soap",
    sound: "pop",
  },
  pan: {
    owner: "grownup",
    name: "Frying pan",
    price: 100,
    about: "Wide, ringing swings that shove robots right across the mat.",
    ratings: [3, 2, 3],
    replaces: { jab: "pan1", low: "panLow", hammer: "panAir" },
    whirlReach: 0.48,
    length: 0.235,
    effect: "ring",
    sound: "clang",
  },
  bat: {
    owner: "grownup",
    name: "Baseball bat",
    price: 180,
    about: "Quick, long swings, then one for the stands. Keep them at bat’s length.",
    ratings: [3, 4, 4],
    replaces: { jab: "bat1", low: "batLow", hammer: "batAir" },
    whirlReach: 0.58,
    length: 0.36,
    sound: "knock",
  },
  sledge: {
    owner: "grownup",
    name: "Sledgehammer",
    price: 300,
    about: "Slow, but light hits can’t stop it, and one blow cracks a guard wide open.",
    ratings: [5, 2, 1],
    replaces: { jab: "sledge1", low: "sledgeLow", hammer: "sledgeAir" },
    whirlReach: 0.5,
    length: 0.25,
    sound: "thud",
  },
  tape: {
    owner: "grownup",
    name: "Tape measure",
    price: 420,
    about: "Shoots out, snaps back and drags robots in. Measure twice, hit once.",
    ratings: [3, 5, 3],
    replaces: { jab: "tape1", low: "tapeLow", hammer: "tapeAir" },
    whirlReach: 0.6,
    longRange: true,
    sound: "snap",
  },
  paint: {
    owner: "grownup",
    name: "Paint cans",
    price: 540,
    about: "Lob them from across the room. A painted robot moves in slow motion.",
    ratings: [4, 5, 2],
    ammo: 4,
    refillFrames: 190,
    replaces: { jab: "paint1", low: "paintLow", hammer: "paintAir" },
    empty: {},
    whirlReach: 0.4,
    longRange: true,
    thrown: true,
  },
  foam: {
    owner: "grownup",
    name: "Fire extinguisher",
    price: 700,
    about: "Buries a robot in foam. Land a free combo before it digs itself out.",
    ratings: [4, 4, 2],
    ammo: 3,
    refillFrames: 190,
    replaces: { jab: "foam1", low: "foamLow", hammer: "foamAir" },
    empty: { jab: "foamBonk", low: "foamLow" },
    whirlReach: 0.44,
    longRange: true,
    length: 0.05,
    effect: "foam",
    sound: "clank",
  },
};

/** Soft enough to swing at a friend. */
export const SOFT_TOYS = ["pillow", "noodle", "hammer", "balloon", "bubble"] as const;
export type SoftToy = (typeof SOFT_TOYS)[number];
export const isSoftToy = (id: GearId | "bare") => (SOFT_TOYS as readonly string[]).includes(id);

const BALLOON_COLOURS = ["#3f9cf5", "#ff6f9f", "#ffb02e"];
export const balloonColour = (i: number) => BALLOON_COLOURS[i % 3];
const PAINT_COLOURS = ["#ff5a36", "#2f8fe0", "#ffc23d", "#35b56a"];
export const paintColour = (i: number) => PAINT_COLOURS[((i % 4) + 4) % 4];

export const GEAR_IDS = Object.keys(GEAR) as GearId[];
export const AMMO_IDS = GEAR_IDS.filter((id) => GEAR[id].ammo);

export type Ammo = Partial<Record<GearId, number>>;
export const fullAmmo = (): Ammo => Object.fromEntries(AMMO_IDS.map((id) => [id, GEAR[id].ammo]));
export const noRefill = (): Ammo => Object.fromEntries(AMMO_IDS.map((id) => [id, 0]));
