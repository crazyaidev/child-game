import type { Foe, FoeKind } from "./data/foes";
import type { Ammo } from "./data/gear";
import type { Seat, Settings } from "./online/messages";
import type { RoomProblem } from "./online/rooms";
import { creditsOf, NEW_SAVE, type Save } from "./save";
import type { GiftNews } from "./secret/gift";
import type { Hand } from "./sim/player";
import type { Action, FighterId, ItemId, MasterId, Mode, OutfitId, ShopTab, Tone } from "./types";

/* What the game tells the interface. The game writes it, React reads it. */

export interface Receipt {
  rows: readonly { label: string; value: string }[];
  total: number;
}

/** What you choose a fighter for. */
export type Goal = "masters" | "men" | "training";

export type Menu =
  | { kind: "title" }
  | { kind: "select"; goal: Goal }
  /** The eight masters, with the seals you have. */
  | { kind: "ladder"; picked: MasterId }
  | { kind: "controls"; from: Menu }
  | { kind: "paused"; during: Goal | "online" }
  /** The end of a match against a master. */
  | {
      kind: "duel";
      won: boolean;
      master: MasterId;
      wins: readonly [yours: number, theirs: number];
      /** You have got this seal for the first time, or on a harder level than before. */
      newSeal: boolean;
      next: MasterId | null;
      receipt: Receipt;
    }
  /** The wooden men. */
  | { kind: "won"; foe: string; next: Pick<Foe, "kind" | "name" | "tip">; receipt: Receipt }
  | { kind: "champion"; seconds: number; bestSeconds: number; bestCombo: number; receipt: Receipt }
  | { kind: "lost"; foe: string; tip: string; receipt: Receipt }
  | { kind: "shop"; tab: ShopTab; picked: ItemId }
  /** Playing with a friend, from finding each other to choosing fighters. */
  | { kind: "friend" }
  /** The end of a match with a friend. `foe` is the last wooden man, and `wins` are yours and his. */
  | {
      kind: "together";
      won: boolean;
      foe: string | null;
      wins: readonly [number, number];
      receipt: Receipt;
    };

/** Shown before a round: who fights whom. */
export interface VersusCard {
  left: Contender;
  /** A friend who fights on the same side. */
  partner?: Contender;
  right: Contender;
  text: string;
  /** It is on its way out, and the fight can be seen again. */
  opening: boolean;
}
export interface Contender {
  name: string;
  looks: OutfitId | FoeKind;
}

/** One side of the fight display. */
export interface SideState {
  name: string;
  /** The same for a narrow screen. */
  short: string;
  /** From 0 to 1. */
  hp: number;
  /** How full the bar for the super move is, from 0 to 100. Wooden men have none. */
  power: number | null;
  /** What a fighter wears, or which wooden man it is, for the portrait. */
  looks: OutfitId | FoeKind | null;
  /** The colour of this side. */
  dye: string;
  /** Rounds won against another player. */
  wins: number;
  /** Seconds until he is back on his feet, when his partner fights on without him. */
  backIn: number;
}

export const NOBODY: SideState = {
  name: "",
  short: "",
  hp: 1,
  power: null,
  looks: null,
  dye: "#8b9691",
  wins: 0,
  backIn: 0,
};

export type Device = "keys" | "pad" | "touch";

export interface UiState {
  /** Why the game didn't start. */
  failure: "no-webgl" | "download" | null;
  /** What became of the code that has just been opened, if one was. */
  news: GiftNews | null;
  /** How much of the first fighter has arrived, in percent. */
  progress: number;
  menu: Menu | null;
  save: Save;
  /** Runs behind the real number for a moment, so you see credits come and go. */
  shownCredits: number;
  /** The other fighter, while he is on his way or when he didn't make it. */
  fetching: { fighter: FighterId; percent: number } | { fighter: FighterId; failed: true } | null;
  soundOn: boolean;
  /** What you play with, so the right buttons are shown. */
  device: Device;

  /** A round or practice is on, or its result is showing. */
  inRound: boolean;
  /** Everything stands still but one, see `sim/trance.ts`. */
  trance: boolean;
  roundLabel: string;
  you: SideState;
  /** Whoever is on the other side: a wooden man, a master, or a friend. */
  foe: SideState;
  /** A friend on your side. */
  partner: SideState | null;
  mode: Mode;
  /** With padded practice gear, because the boy is in it. */
  padded: boolean;
  /** The clock of a round between two players. */
  clock: number;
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

  online: OnlineState;
}

export type OnlineProblem =
  | RoomProblem
  /** Nobody came into your room for a long time. */
  | "expired"
  /** The room is there, but its host doesn't react. */
  | "no-answer"
  /** The two networks don't let the browsers reach each other. */
  | "no-way"
  | "other-version"
  | "left"
  | "lost"
  /** The friend's fighter didn't arrive. */
  | "download"
  /** This browser can't connect to another one. */
  | "unsupported";

/** Playing with a friend. */
export interface OnlineState {
  /** At the door you open a room or enter a code. Together you choose fighters, and play. */
  stage: "door" | "opening" | "waiting" | "joining" | "together";
  /** The code of the room, or what you typed so far. */
  code: string;
  problem: OnlineProblem | null;
  /** You opened the room, so you decide what is played. */
  host: boolean;
  settings: Settings;
  /** There is no direct line between the two of you, so everything goes round by the site. */
  round: boolean;
  ready: boolean;
  friend: Seat | null;
  /** What has arrived of the fighter your friend has picked, in percent. */
  fetching: number | null;
  /** The match stands still: your friend has paused, or nothing arrives from him. */
  held: "away" | "silent" | null;
}

export const NOT_ONLINE: OnlineState = {
  stage: "door",
  code: "",
  problem: null,
  host: false,
  settings: { mode: "versus", level: 1 },
  round: false,
  ready: false,
  friend: null,
  fetching: null,
  held: null,
};

export const INITIAL_UI: UiState = {
  failure: null,
  news: null,
  progress: 0,
  menu: null,
  save: NEW_SAVE,
  shownCredits: creditsOf(NEW_SAVE),
  fetching: null,
  soundOn: true,
  device: "keys",
  inRound: false,
  trance: false,
  roundLabel: "",
  you: NOBODY,
  foe: NOBODY,
  partner: null,
  mode: "solo",
  padded: false,
  clock: 0,
  bag: ["bare"],
  hand: "bare",
  ammo: {},
  card: null,
  banner: { text: "", tone: "go", seconds: 0, id: 0 },
  combo: 0,
  callout: "",
  pressed: {},
  online: NOT_ONLINE,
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
