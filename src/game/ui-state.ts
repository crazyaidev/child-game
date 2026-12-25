import type { Foe, FoeKind } from "./data/foes";
import type { Ammo } from "./data/gear";
import { creditsOf, NEW_SAVE, type Save } from "./save";
import type { Hand } from "./sim/player";
import type { Action, FighterId, ItemId, OutfitId, ShopTab, Tone } from "./types";

/* What the game tells the interface. The game writes it, React reads it. */

export interface Receipt {
  rows: readonly { label: string; value: string }[];
  total: number;
}

export type Menu =
  | { kind: "title" }
  | { kind: "setup" }
  | { kind: "controls"; from: Menu }
  | { kind: "paused"; practice: boolean }
  | { kind: "won"; foe: string; next: Pick<Foe, "kind" | "name" | "tip">; receipt: Receipt }
  | { kind: "champion"; seconds: number; bestSeconds: number; bestCombo: number; receipt: Receipt }
  | { kind: "lost"; foe: string; tip: string; receipt: Receipt }
  | { kind: "shop"; tab: ShopTab; picked: ItemId };

/** Shown before a round: who fights whom. */
export interface VersusCard {
  left: Contender;
  right: Contender;
  text: string;
  /** It is on its way out, and the fight can be seen again. */
  opening: boolean;
}
export interface Contender {
  name: string;
  looks: OutfitId | FoeKind;
}

/** The portraits in assets/faces.webp, from left to right. */
export type Mood = "calm" | "hurt" | "laughing" | "tired";

/** One side of the fight display. */
export interface SideState {
  name: string;
  /** From 0 to 1. */
  hp: number;
  /** From 0 to 100. Robots have none. */
  honey: number | null;
  /** What a fighter wears, for his face. Robots have a face of their own. */
  outfit: OutfitId | null;
  mood: Mood;
  /** Rounds won against a friend. */
  wins: number;
  /** Seconds until he is back on his feet, when his partner fights on without him. */
  backIn: number;
}

const NOBODY: SideState = {
  name: "",
  hp: 1,
  honey: null,
  outfit: null,
  mood: "calm",
  wins: 0,
  backIn: 0,
};

export interface UiState {
  /** Why the game didn't start. */
  failure: "no-webgl" | "download" | null;
  /** How much of the first fighter has arrived, in percent. */
  progress: number;
  menu: Menu | null;
  save: Save;
  /** Runs behind the real number for a moment, so you see credits come and go. */
  shownCredits: number;
  /** The other fighter, while he is on his way or when he didn't make it. */
  fetching: { fighter: FighterId; percent: number } | { fighter: FighterId; failed: true } | null;
  soundOn: boolean;

  /** A round or practice is on, or its result is showing. */
  inRound: boolean;
  roundLabel: string;
  you: SideState;
  /** Whoever is on the other side: a robot, or a friend. */
  foe: SideState;
  /** Changes whenever the robot's face has to be drawn again. */
  foeFace: string;
  bag: readonly Hand[];
  hand: Hand;
  ammo: Ammo;

  card: VersusCard | null;
  /** The big words in the middle. The number tells two of the same apart. */
  banner: { text: string; tone: Tone; seconds: number; id: number };
  /** Hits in a row. */
  combo: number;
  /** A hint about what just happened. */
  callout: string;
  /** Lit up in the key guide. */
  pressed: Readonly<Partial<Record<Action | "swap", boolean>>>;
}

export const INITIAL_UI: UiState = {
  failure: null,
  progress: 0,
  menu: null,
  save: NEW_SAVE,
  shownCredits: creditsOf(NEW_SAVE),
  fetching: null,
  soundOn: true,
  inRound: false,
  roundLabel: "",
  you: NOBODY,
  foe: NOBODY,
  foeFace: "",
  bag: ["bare"],
  hand: "bare",
  ammo: {},
  card: null,
  banner: { text: "", tone: "go", seconds: 0, id: 0 },
  combo: 0,
  callout: "",
  pressed: {},
};

export class UiStore {
  private state = INITIAL_UI;
  private readonly listeners = new Set<() => void>();

  get = () => this.state;

  /** Tells the interface only when something really changed. */
  set(changes: Partial<UiState>) {
    const keys = Object.keys(changes) as (keyof UiState)[];
    if (keys.every((key) => Object.is(this.state[key], changes[key]))) return;
    this.state = { ...this.state, ...changes };
    for (const listener of this.listeners) listener();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
}
