import type { Ammo } from "./data/gear";
import type { Hand } from "./fighter/player";
import { creditsOf, NEW_SAVE, type Save } from "./save";
import type { Action, FighterId, ItemId, ShopTab } from "./types";

/* What the game tells the interface. The game writes it, React reads it. */

export interface Receipt {
  rows: readonly { label: string; value: string }[];
  total: number;
}

export type Menu =
  | { kind: "title" }
  | { kind: "paused"; practice: boolean }
  | { kind: "won"; foe: string; next: { name: string; tip: string }; receipt: Receipt }
  | { kind: "champion"; seconds: number; bestSeconds: number; bestCombo: number; receipt: Receipt }
  | { kind: "lost"; foe: string; tip: string; receipt: Receipt }
  | { kind: "shop"; tab: ShopTab; picked: ItemId };

/** The portraits in assets/faces.webp, from left to right. */
export type Mood = "calm" | "hurt" | "laughing" | "tired";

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
  foeName: string;
  hp: number;
  honey: number;
  /** From 0 to 1. */
  foeHp: number;
  mood: Mood;
  /** Changes whenever the robot's portrait has to be drawn again. */
  foeFace: string;
  bag: readonly Hand[];
  hand: Hand;
  ammo: Ammo;

  /** The big words in the middle. The number tells two of the same apart. */
  banner: { text: string; id: number };
  /** The combo counter, or a hint. */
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
  foeName: "",
  hp: 100,
  honey: 0,
  foeHp: 1,
  mood: "calm",
  foeFace: "",
  bag: ["bare"],
  hand: "bare",
  ammo: {},
  banner: { text: "", id: 0 },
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
