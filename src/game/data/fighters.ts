import type { FighterId, GearId, OutfitId, Range } from "../types";
import { GROWNUP_MOVES, type Move, type MoveId } from "./moves";
import type { DyedMaterial } from "./outfits";

export type Look =
  "focus" | "shout" | "ouch" | "brace" | "dizzy" | "laugh" | "smile" | "blow" | "tired";
/** Weights of the model's own expression shapes. A name without a side means both sides. */
export type Expression = Record<string, number>;

export interface Fighter {
  name: string;
  /** His 3D model, and its size for the loading bar. */
  model: string;
  bytes: number;
  /** What he wears before he owns anything else. */
  ownClothes: OutfitId;
  /** How tall he is for the robots: standing, and ducking. */
  tall: Range;
  /** Half his width: for hits, and for standing next to a robot. */
  halfWidth: number;
  bodyWidth: number;
  /** Metres walked in one turn of the walking animation. */
  stride: number;
  /** Size of the room around him, so a grown man doesn't look like a giant in it. */
  roomScale: number;
  /** How much more height the camera leaves for him. */
  headroom: number;
  /** Where gear sits in his fist: along the fingers, off the palm. */
  grip: Range;
  shopName: string;
  tabs: Record<"gear" | "outfits", string>;
  /** What he calls his gear. */
  gearWord: "toy" | "tool";
  goods: string;
  superName: string;
  /** For screen readers. */
  description: string;
  dyes: readonly DyedMaterial[];
  moves: Partial<Record<MoveId, Move>>;
  looks: Partial<Record<Look, Expression>>;
  /** What the shop shows first. */
  firstPick: { gear: GearId; outfits: OutfitId };
}

/** Each fighter has his own model, reach, gear and outfits. They spend from the same credits. */
export const FIGHTERS: Record<FighterId, Fighter> = {
  kid: {
    name: "Kid",
    model: new URL("../../assets/kid.glb", import.meta.url).href,
    bytes: 6_658_196,
    ownClothes: "bear",
    tall: [0.7, 0.585],
    halfWidth: 0.095,
    bodyWidth: 0.085,
    stride: 0.167,
    roomScale: 1,
    headroom: 1,
    grip: [0.032, 0.013],
    shopName: "Toy shop",
    tabs: { gear: "Toy weapons", outfits: "Outfits" },
    gearWord: "toy",
    goods: "toys and outfits",
    superName: "Bear whirl",
    description: "the boy",
    dyes: ["Hoodie", "Joggers", "Sneakers", "Skin"],
    moves: {},
    looks: {},
    firstPick: { gear: "pillow", outfits: "dojo" },
  },
  grownup: {
    name: "Grown-up",
    model: new URL("../../assets/grownup.glb", import.meta.url).href,
    bytes: 7_193_896,
    ownClothes: "tee",
    tall: [0.725, 0.585],
    halfWidth: 0.1,
    bodyWidth: 0.095,
    stride: 0.201,
    roomScale: 0.85,
    headroom: 1.24,
    grip: [0.0375, 0.0152],
    shopName: "Tool shop",
    tabs: { gear: "Gear", outfits: "Outfits" },
    gearWord: "tool",
    goods: "gear and outfits",
    superName: "Whirlwind",
    description: "a man in glasses",
    dyes: ["Shirt", "Arms", "Jeans", "Trainers"],
    moves: GROWNUP_MOVES,
    looks: {
      smile: { mouthSmile: 0.75, eyeSquint: 0.22, browOuterUp: 0.15 },
      laugh: { eyeSquint: 0.75, jawOpen: 0.42, mouthSmile: 1, browOuterUp: 0.2 },
      focus: { browDown: 0.8, mouthClose: 1, eyeSquint: 0.28 },
      shout: { browDown: 1, jawOpen: 0.42, mouthFrown: 0.2, eyeSquint: 0.3 },
      tired: { browInnerUp: 0.9, mouthFrown: 0.55, eyeBlink: 0.22 },
    },
    firstPick: { gear: "pan", outfits: "slugger" },
  },
};

export const FIGHTER_IDS = Object.keys(FIGHTERS) as FighterId[];

/** The faces a fighter pulls, unless he has his own way of doing it. */
export const LOOKS: Record<Look, Expression> = {
  focus: { browDown: 0.75, mouthClose: 0.9, mouthSmile: 0.2, eyeSquint: 0.12 },
  shout: { browDown: 1, jawOpen: 0.5, mouthFrown: 0.25, eyeSquint: 0.25 },
  ouch: { eyeBlink: 0.9, browInnerUp: 0.8, jawOpen: 0.32, mouthFrown: 0.8, mouthPucker: 0.2 },
  brace: { browDown: 0.9, eyeSquint: 0.5, mouthClose: 1, cheekPuff: 0.7 },
  dizzy: { eyeBlink: 0.42, browInnerUp: 0.9, jawOpen: 0.22, mouthFrown: 0.5 },
  laugh: { eyeSquint: 1, jawOpen: 0.5, mouthSmile: 1 },
  smile: {},
  blow: { mouthPucker: 1, cheekPuff: 0.55, browInnerUp: 0.5, eyeSquint: 0.15 },
  tired: { browInnerUp: 1, mouthClose: 0.75, mouthFrown: 0.55, browDown: 0.2 },
};
