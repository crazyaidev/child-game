import type { FighterId, GearId, MasterId, OutfitId, Range, StageId } from "../types";
import type { Moveset } from "./moves";
import type { DyedMaterial } from "./outfits";
import { FANG } from "./skills/fang";
import { FONG } from "./skills/fong";
import { GROWNUP } from "./skills/grownup";
import { HUNG } from "./skills/hung";
import { KID } from "./skills/kid";
import { WANGLANG } from "./skills/wanglang";
import { WUSONG } from "./skills/wusong";
import { YANQING } from "./skills/yanqing";
import { YIM } from "./skills/yim";
import { ZHANG } from "./skills/zhang";

export type Look =
  | "focus"
  | "shout"
  | "ouch"
  | "brace"
  | "dizzy"
  | "laugh"
  | "smile"
  | "blow"
  | "tired"
  | "calm"
  /** With closed eyes. */
  | "dream";
/** Weights of the model's own expression shapes. A name without a side means both sides. */
export type Expression = Record<string, number>;

/** How he compares with the others, out of five. */
export interface Strengths {
  power: number;
  speed: number;
  reach: number;
  leap: number;
  defence: number;
}

export interface Fighter {
  name: string;
  /** What fits on a small banner. */
  short: string;
  /** His name in Chinese, or what the masters would call him. */
  chinese: string;
  style: string;
  styleChinese: string;
  /** The one thing he does better than anybody. */
  specialty: string;
  /** Who he is, in two sentences. */
  about: string;
  /** What works against him. */
  tip: string;
  strengths: Strengths;
  /** In centimetres and kilograms. */
  height: number;
  weight: number;
  /** The colour of his cloth: his banner, his health bar, his side of the screen. */
  dye: string;
  home: StageId;

  /** His 3D model, and its size for the loading bar. */
  model: string;
  bytes: number;
  /** What he wears before he owns anything else. */
  ownClothes: OutfitId;
  /** How tall he is in the fight: standing, and ducking. */
  tall: Range;
  /** Half his width: for hits, and for standing next to somebody. */
  halfWidth: number;
  bodyWidth: number;
  /** Metres walked in one turn of the walking animation. */
  stride: number;
  /** How fast he walks, in metres a second: ahead, and back. */
  walk: Range;
  /** How far a dash takes him, in metres: ahead, and back. */
  dash: Range;
  /** How fast he jumps, in metres a second: up, and ahead. */
  jump: Range;
  /** Damage he takes, compared with the others. */
  takes: number;
  dyes: readonly DyedMaterial[];
  /** Everything he can do with his bare hands. */
  skills: Moveset;
  looks: Partial<Record<Look, Expression>>;
  /** Where gear sits in his fist: along the fingers, off the palm. */
  grip: Range;
  /** How much further, and how many times as high, he swings gear than its numbers say. */
  swings: { reach: number; height: number };
  /** The first gear the shop offers him. The masters buy none: they need nothing but their hands. */
  gear?: GearId;
}

/** Grown-ups pull smaller faces. */
const COMPOSED: Partial<Record<Look, Expression>> = {
  smile: { mouthSmile: 0.45, eyeSquint: 0.12 },
  laugh: { mouthSmile: 0.7, eyeSquint: 0.35, browOuterUp: 0.15 },
  focus: { browDown: 0.55, mouthClose: 1, eyeSquint: 0.16 },
  calm: { mouthClose: 1 },
  shout: { browDown: 0.95, jawOpen: 0.36, mouthFrown: 0.25, eyeSquint: 0.25 },
  tired: { browInnerUp: 0.7, mouthFrown: 0.45, jawOpen: 0.12, eyeBlink: 0.16 },
};

/**
 * Eight great names of Chinese martial arts, and two people from today. Height, reach and stride are those of the
 * bodies they really have in the game: a metre here is 1.96 metres in life.
 */
export const FIGHTERS: Record<FighterId, Fighter> = {
  zhang: {
    name: "Zhang Sanfeng",
    short: "Zhang",
    chinese: "張三豐",
    style: "Tai chi",
    styleChinese: "太極拳",
    specialty: "Catches an attack and sends it back",
    about:
      "The hermit of Mount Wudang, whom legend calls the father of tai chi. He never hurries, and he never meets force with force.",
    tip: "He only catches what comes at him. Throw him, or wait until his catch has passed.",
    strengths: { power: 3, speed: 2, reach: 4, leap: 2, defence: 5 },
    height: 188,
    weight: 82,
    dye: "#5f7a92",
    home: "temple",
    model: new URL("../../assets/models/zhang.glb", import.meta.url).href,
    bytes: 2_627_872,
    ownClothes: "zhang",
    tall: [0.89, 0.66],
    halfWidth: 0.11,
    bodyWidth: 0.1,
    stride: 0.255,
    walk: [0.72, 0.62],
    dash: [0.56, 0.52],
    jump: [2.9, 1.25],
    takes: 0.87,
    dyes: [],
    skills: ZHANG,
    looks: { ...COMPOSED, focus: { mouthClose: 1, browDown: 0.2 } },
    grip: [0.048, 0.0195],
    swings: { reach: 0.15, height: 1.26 },
  },
  yim: {
    name: "Yim Wing-chun",
    short: "Yim",
    chinese: "嚴詠春",
    style: "Wing Chun",
    styleChinese: "詠春拳",
    specialty: "The fastest hands of all",
    about:
      "The young woman who gave Wing Chun its name. She stays close, keeps to the middle line and hits three times before others hit once.",
    tip: "Her arms are short. Stay a step away and hit her with your longest kicks.",
    strengths: { power: 2, speed: 5, reach: 1, leap: 3, defence: 3 },
    height: 160,
    weight: 52,
    dye: "#8a3350",
    home: "hall",
    model: new URL("../../assets/models/yim.glb", import.meta.url).href,
    bytes: 2_390_412,
    ownClothes: "yim",
    tall: [0.76, 0.57],
    halfWidth: 0.095,
    bodyWidth: 0.085,
    stride: 0.215,
    walk: [1.0, 0.82],
    dash: [0.66, 0.58],
    jump: [3.0, 1.4],
    takes: 1.16,
    dyes: [],
    skills: YIM,
    looks: COMPOSED,
    grip: [0.041, 0.0166],
    swings: { reach: 0.06, height: 1.08 },
  },
  wusong: {
    name: "Wu Song",
    short: "Wu Song",
    chinese: "武松",
    style: "Drunken fist",
    styleChinese: "醉拳",
    specialty: "Sways out of the way, then kicks twice",
    about:
      "The giant of the novel Water Margin, who beat a tiger with his bare hands. He reels as if he might fall, and that is when he hits.",
    tip: "He sways under high attacks. Hit him low, while he stumbles.",
    strengths: { power: 5, speed: 3, reach: 5, leap: 3, defence: 2 },
    height: 192,
    weight: 104,
    dye: "#8c3527",
    home: "bamboo",
    model: new URL("../../assets/models/wusong.glb", import.meta.url).href,
    bytes: 2_742_532,
    ownClothes: "wusong",
    tall: [0.91, 0.68],
    halfWidth: 0.125,
    bodyWidth: 0.115,
    stride: 0.255,
    walk: [0.86, 0.68],
    dash: [0.68, 0.56],
    jump: [3.0, 1.4],
    takes: 1.04,
    dyes: [],
    skills: WUSONG,
    looks: { ...COMPOSED, focus: { mouthSmile: 0.2, eyeBlink: 0.16, browOuterUp: 0.2 } },
    grip: [0.05, 0.0204],
    swings: { reach: 0.22, height: 1.3 },
  },
  yanqing: {
    name: "Yan Qing",
    short: "Yan Qing",
    chinese: "燕青",
    style: "Wrestling",
    styleChinese: "相撲",
    specialty: "Throws that beat any guard",
    about:
      "The Prodigal of Water Margin: tattooed, quick-witted, and small only next to the giants he has thrown off the platform.",
    tip: "His throws beat any guard. Keep your distance, or jump when he reaches out.",
    strengths: { power: 4, speed: 4, reach: 3, leap: 2, defence: 3 },
    height: 178,
    weight: 73,
    dye: "#1f6a6a",
    home: "temple",
    model: new URL("../../assets/models/yanqing.glb", import.meta.url).href,
    bytes: 2_648_696,
    ownClothes: "yanqing",
    tall: [0.76, 0.63],
    halfWidth: 0.115,
    bodyWidth: 0.1,
    stride: 0.24,
    walk: [0.95, 0.74],
    dash: [0.72, 0.58],
    jump: [2.95, 1.35],
    takes: 0.98,
    dyes: [],
    skills: YANQING,
    looks: COMPOSED,
    grip: [0.046, 0.0187],
    swings: { reach: 0.19, height: 1.08 },
  },
  hung: {
    name: "Hung Hei-gun",
    short: "Hung",
    chinese: "洪熙官",
    style: "Hung Ga",
    styleChinese: "洪拳",
    specialty: "The hardest blows, and one hit doesn’t stop him",
    about:
      "Tiger claws, crane’s beak and forearms like iron. He stands so deep and so firm that others bounce off him.",
    tip: "Light hits don’t stop his tiger. Guard his heavy blows, then strike back.",
    strengths: { power: 5, speed: 2, reach: 3, leap: 2, defence: 5 },
    height: 171,
    weight: 93,
    dye: "#33507f",
    home: "hall",
    model: new URL("../../assets/models/hung.glb", import.meta.url).href,
    bytes: 2_617_136,
    ownClothes: "hung",
    tall: [0.74, 0.61],
    halfWidth: 0.13,
    bodyWidth: 0.115,
    stride: 0.222,
    walk: [0.68, 0.54],
    dash: [0.52, 0.46],
    jump: [2.8, 1.15],
    takes: 0.94,
    dyes: [],
    skills: HUNG,
    looks: { ...COMPOSED, shout: { browDown: 1, jawOpen: 0.55, mouthFrown: 0.3, eyeSquint: 0.2 } },
    grip: [0.047, 0.0191],
    swings: { reach: 0.14, height: 1.05 },
  },
  fong: {
    name: "Fong Sai-yuk",
    short: "Fong",
    chinese: "方世玉",
    style: "Southern Shaolin",
    styleChinese: "少林拳",
    specialty: "The highest leaps and flying kicks",
    about:
      "Twenty years old and never on the ground for long. Folk tales say he won his first contest on the platform as a boy.",
    tip: "He comes from above. Guard standing up, and hit him when he lands.",
    strengths: { power: 3, speed: 5, reach: 3, leap: 5, defence: 2 },
    height: 170,
    weight: 64,
    dye: "#b0632a",
    home: "temple",
    model: new URL("../../assets/models/fong.glb", import.meta.url).href,
    bytes: 2_398_960,
    ownClothes: "fong",
    tall: [0.83, 0.6],
    halfWidth: 0.1,
    bodyWidth: 0.09,
    stride: 0.233,
    walk: [1.02, 0.86],
    dash: [0.74, 0.64],
    jump: [3.55, 1.65],
    takes: 0.95,
    dyes: [],
    skills: FONG,
    looks: COMPOSED,
    grip: [0.044, 0.0179],
    swings: { reach: 0.15, height: 1.18 },
  },
  fang: {
    name: "Fang Qiniang",
    short: "Fang",
    chinese: "方七娘",
    style: "White Crane",
    styleChinese: "白鶴拳",
    specialty: "Keeps everybody at a distance",
    about:
      "She watched a crane fend off a pole with its wings, and built a style on it. Her wings push you away before you get close.",
    tip: "She wins from far away. Jump over her gusts and stay close.",
    strengths: { power: 2, speed: 3, reach: 5, leap: 4, defence: 3 },
    height: 168,
    weight: 54,
    dye: "#7c8a94",
    home: "bamboo",
    model: new URL("../../assets/models/fang.glb", import.meta.url).href,
    bytes: 2_468_196,
    ownClothes: "fang",
    tall: [0.83, 0.59],
    halfWidth: 0.095,
    bodyWidth: 0.085,
    stride: 0.233,
    walk: [0.86, 0.82],
    dash: [0.6, 0.68],
    jump: [3.25, 1.45],
    takes: 0.88,
    dyes: [],
    skills: FANG,
    looks: COMPOSED,
    grip: [0.043, 0.0175],
    swings: { reach: 0.15, height: 1.18 },
  },
  wanglang: {
    name: "Wang Lang",
    short: "Wang Lang",
    chinese: "王朗",
    style: "Praying Mantis",
    styleChinese: "螳螂拳",
    specialty: "Hooks that pull a guard open",
    about:
      "He studied how a mantis takes a cicada and copied its forelegs. His hooks catch your arms, and then the blows come in a flood.",
    tip: "His hooks pull your guard open. Strike first, before he gets hold of an arm.",
    strengths: { power: 3, speed: 4, reach: 4, leap: 3, defence: 3 },
    height: 179,
    weight: 68,
    dye: "#577035",
    home: "bamboo",
    model: new URL("../../assets/models/wanglang.glb", import.meta.url).href,
    bytes: 2_683_960,
    ownClothes: "wanglang",
    tall: [0.8, 0.63],
    halfWidth: 0.1,
    bodyWidth: 0.09,
    stride: 0.241,
    walk: [0.94, 0.78],
    dash: [0.66, 0.58],
    jump: [3.05, 1.4],
    takes: 1.03,
    dyes: [],
    skills: WANGLANG,
    looks: COMPOSED,
    grip: [0.0485, 0.0197],
    swings: { reach: 0.18, height: 1.14 },
  },
  grownup: {
    name: "The challenger",
    short: "Challenger",
    chinese: "弟子",
    style: "Boxing and kicks",
    styleChinese: "散打",
    specialty: "Good at everything, and brings his own gear",
    about:
      "Twenty-four, in glasses, and with no master but himself. Against the wooden men he fights with whatever he has at hand.",
    tip: "He has no weakness, and no secret either. Mix high, low and throws.",
    strengths: { power: 3, speed: 3, reach: 3, leap: 3, defence: 3 },
    height: 175,
    weight: 70,
    dye: "#3f6ea8",
    home: "hall",
    model: new URL("../../assets/models/grownup.glb", import.meta.url).href,
    bytes: 3_543_528,
    ownClothes: "tee",
    tall: [0.84, 0.62],
    halfWidth: 0.105,
    bodyWidth: 0.095,
    stride: 0.236,
    walk: [0.88, 0.72],
    dash: [0.66, 0.56],
    jump: [3.05, 1.4],
    takes: 1.02,
    dyes: ["Shirt", "Arms", "Jeans", "Trainers"],
    skills: GROWNUP,
    looks: {
      ...COMPOSED,
      smile: { mouthSmile: 0.6, eyeSquint: 0.18, browOuterUp: 0.15 },
      laugh: { eyeSquint: 0.6, jawOpen: 0.3, mouthSmile: 0.9, browOuterUp: 0.2 },
    },
    grip: [0.045, 0.0182],
    swings: { reach: 0.15, height: 1.2 },
    gear: "pan",
  },
  kid: {
    name: "The boy",
    short: "The boy",
    chinese: "學童",
    style: "Children’s class",
    styleChinese: "少林拳",
    specialty: "Practises with staff, stick, fan and shield",
    about:
      "He has just joined the children’s class. Whoever meets him picks up the same padded practice gear, because that is how beginners learn.",
    tip: "He is small, so high attacks go over him. Swing low.",
    strengths: { power: 1, speed: 4, reach: 1, leap: 3, defence: 3 },
    height: 92,
    weight: 14,
    dye: "#3b5bb8",
    home: "temple",
    model: new URL("../../assets/models/kid.glb", import.meta.url).href,
    bytes: 3_495_004,
    ownClothes: "bear",
    tall: [0.545, 0.42],
    halfWidth: 0.095,
    bodyWidth: 0.085,
    stride: 0.15,
    walk: [0.72, 0.56],
    dash: [0.44, 0.38],
    jump: [3.0, 1.0],
    takes: 0.84,
    dyes: ["Hoodie", "Joggers", "Sneakers", "Skin"],
    skills: KID,
    looks: {},
    grip: [0.0254, 0.0103],
    swings: { reach: -0.02, height: 0.78 },
    gear: "stick",
  },
};

export const FIGHTER_IDS = Object.keys(FIGHTERS) as FighterId[];
/** In the order in which they wait for a challenger. */
export const MASTER_IDS: readonly MasterId[] = [
  "yanqing",
  "fong",
  "wanglang",
  "fang",
  "yim",
  "hung",
  "wusong",
  "zhang",
];
export const isMaster = (id: FighterId): id is MasterId =>
  (MASTER_IDS as readonly FighterId[]).includes(id);

/** The faces a fighter pulls, unless he has his own way of doing it. */
export const LOOKS: Record<Look, Expression> = {
  calm: {},
  focus: { browDown: 0.75, mouthClose: 0.9, mouthSmile: 0.2, eyeSquint: 0.12 },
  shout: { browDown: 1, jawOpen: 0.5, mouthFrown: 0.25, eyeSquint: 0.25 },
  ouch: { eyeBlink: 0.85, browInnerUp: 0.7, jawOpen: 0.28, mouthFrown: 0.7, mouthPucker: 0.15 },
  brace: { browDown: 0.9, eyeSquint: 0.5, mouthClose: 1, cheekPuff: 0.4 },
  dizzy: { eyeBlink: 0.6, browInnerUp: 0.7, jawOpen: 0.18, mouthFrown: 0.45 },
  laugh: { eyeSquint: 1, jawOpen: 0.5, mouthSmile: 1 },
  smile: {},
  dream: { eyeBlink: 1, browInnerUp: 0.25, mouthSmile: 0.1 },
  blow: { mouthPucker: 1, cheekPuff: 0.55, browInnerUp: 0.5, eyeSquint: 0.15 },
  tired: { browInnerUp: 1, mouthClose: 0.75, mouthFrown: 0.55, browDown: 0.2 },
};
