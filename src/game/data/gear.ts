import type { ImpactId } from "../effects/impacts";
import type { SoundId } from "../sound";
import type { FighterId, GearId } from "../types";

/** What it does on a light and on a heavy punch, ducking, and in the air. */
export type Swings = Readonly<Record<"light" | "heavy" | "low" | "air", string>>;

export interface Gear {
  owner: FighterId;
  name: string;
  price: number;
  about: string;
  /** Power, reach and speed, out of five, as the shop shows them. */
  ratings: readonly [number, number, number];
  swings: Swings;
  /** What is left when he has none to throw. Where there is nothing, he uses his fists. */
  empty?: Partial<Swings>;
  /** Reach of the super move while he holds it. */
  whirlReach: number;
  length?: number;
  effect?: ImpactId;
  sound?: SoundId;
  /** It hits from far away, so wooden men come closer. */
  longRange?: boolean;
  thrown?: boolean;
  ammo?: number;
  refillFrames?: number;
}

const swings = (light: string, heavy: string, low: string, air: string): Swings => ({
  light,
  heavy,
  low,
  air,
});

export const GEAR: Record<GearId, Gear> = {
  stick: {
    owner: "kid",
    name: "Short stick",
    price: 100,
    about: "The first thing every beginner is handed. Quick, in combinations of three.",
    ratings: [3, 2, 4],
    swings: swings("stick1", "stick3", "stickLow", "stickAir"),
    whirlReach: 0.47,
    length: 0.26,
    sound: "pad",
  },
  staff: {
    owner: "kid",
    name: "Practice staff",
    price: 180,
    about: "Waxwood with padded ends. The longest reach in class.",
    ratings: [2, 4, 5],
    swings: swings("staff1", "staff3", "staffLow", "staffAir"),
    whirlReach: 0.62,
    length: 0.44,
    sound: "pad",
  },
  shield: {
    owner: "kid",
    name: "Kick shield",
    price: 300,
    about: "Slow, but light hits can’t stop it, and one push opens any guard.",
    ratings: [5, 2, 1],
    swings: swings("shield1", "shield2", "shieldLow", "shieldAir"),
    whirlReach: 0.49,
    length: 0.2,
    sound: "padHeavy",
  },
  ropeball: {
    owner: "kid",
    name: "Rope ball",
    price: 420,
    about: "A cloth ball on a cord. Hits on the way out and on the way back.",
    ratings: [3, 5, 3],
    swings: swings("rope1", "rope1", "ropeLow", "ropeAir"),
    whirlReach: 0.6,
    longRange: true,
    sound: "pad",
  },
  bags: {
    owner: "kid",
    name: "Throwing bags",
    price: 540,
    about: "Small cloth bags filled with grain, to train the eye and the wrist.",
    ratings: [4, 5, 2],
    ammo: 4,
    refillFrames: 190,
    swings: swings("bag1", "bagLow", "bagLow", "bagAir"),
    empty: {},
    whirlReach: 0.38,
    longRange: true,
    thrown: true,
  },
  fan: {
    owner: "kid",
    name: "Practice fan",
    price: 700,
    about: "Snaps open and sends a gust of air. Folded, it raps like a stick.",
    ratings: [3, 4, 4],
    swings: swings("fan1", "fanGust", "fanLow", "fanAir"),
    whirlReach: 0.43,
    longRange: true,
    length: 0.2,
    sound: "pad",
  },
  pan: {
    owner: "grownup",
    name: "Frying pan",
    price: 100,
    about: "Wide, ringing swings that push anybody back.",
    ratings: [3, 2, 3],
    swings: swings("pan1", "pan3", "panLow", "panAir"),
    whirlReach: 0.48,
    length: 0.235,
    effect: "ring",
    sound: "clang",
  },
  bat: {
    owner: "grownup",
    name: "Baseball bat",
    price: 180,
    about: "Quick, long swings that keep everybody at bat’s length.",
    ratings: [3, 4, 4],
    swings: swings("bat1", "bat3", "batLow", "batAir"),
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
    swings: swings("sledge1", "sledge2", "sledgeLow", "sledgeAir"),
    whirlReach: 0.5,
    length: 0.25,
    sound: "thud",
  },
  tape: {
    owner: "grownup",
    name: "Tape measure",
    price: 420,
    about: "Shoots out, snaps back and drags the other one in.",
    ratings: [3, 5, 3],
    swings: swings("tape1", "tape1", "tapeLow", "tapeAir"),
    whirlReach: 0.6,
    longRange: true,
    sound: "snap",
  },
  paint: {
    owner: "grownup",
    name: "Paint cans",
    price: 540,
    about: "Lob them from far away. Whoever is covered in paint slows down.",
    ratings: [4, 5, 2],
    ammo: 4,
    refillFrames: 190,
    swings: swings("paint1", "paintLow", "paintLow", "paintAir"),
    empty: {},
    whirlReach: 0.4,
    longRange: true,
    thrown: true,
  },
  foam: {
    owner: "grownup",
    name: "Fire extinguisher",
    price: 700,
    about: "Buries the other one in foam. Land a free combo before he digs himself out.",
    ratings: [4, 4, 2],
    ammo: 3,
    refillFrames: 190,
    swings: swings("foam1", "foamBonk", "foamLow", "foamAir"),
    empty: { light: "foamBonk", heavy: "foamBonk", low: "foamLow" },
    whirlReach: 0.44,
    longRange: true,
    length: 0.05,
    effect: "foam",
    sound: "clank",
  },
};

/** Whoever meets the boy picks one of these, because that is how beginners practise. All of it is padded. */
export const PADDED = ["stick", "staff", "shield", "bags", "fan"] as const;
export type PaddedGearId = (typeof PADDED)[number];

const BAG_COLOURS = ["#2c4a7a", "#8f3427", "#b98a35", "#3f6b4b"];
export const bagColour = (i: number) => BAG_COLOURS[((i % 4) + 4) % 4];
const PAINT_COLOURS = ["#ff5a36", "#2f8fe0", "#ffc23d", "#35b56a"];
export const paintColour = (i: number) => PAINT_COLOURS[((i % 4) + 4) % 4];

export const GEAR_IDS = Object.keys(GEAR) as GearId[];
export const AMMO_IDS = GEAR_IDS.filter((id) => GEAR[id].ammo);

export type Ammo = Partial<Record<GearId, number>>;
export const fullAmmo = (): Ammo => Object.fromEntries(AMMO_IDS.map((id) => [id, GEAR[id].ammo]));
export const noRefill = (): Ammo => Object.fromEntries(AMMO_IDS.map((id) => [id, 0]));
