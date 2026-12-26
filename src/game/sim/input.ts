import type { Motion } from "../data/moves";
import type { Action, Button, Facing } from "../types";

export const ACTIONS: readonly Action[] = [
  "left",
  "right",
  "up",
  "down",
  "lightPunch",
  "heavyPunch",
  "lightKick",
  "heavyKick",
  "special",
  "throw",
  "super",
];
export const BUTTONS: readonly Button[] = ["lightPunch", "heavyPunch", "lightKick", "heavyKick"];

const COUNT = ACTIONS.length;
const HELD = (1 << COUNT) - 1;
const SWAP = 2 * COUNT;
const TRANCE = 1 << (SWAP + 3);
const bitOf = (action: Action) => 1 << ACTIONS.indexOf(action);

/**
 * What one player does in one step, packed into a number that is cheap to send. Bits 0 to 10 are the actions he holds
 * down, bits 11 to 21 the ones he has just pressed, and the three after that ask for something from his bag:
 * 1 is the next thing, from 2 on it is a place in the bag. Bit 25 is for somebody who knows how, see `trance.ts`.
 */
export type InputBits = number;

/** The same keys still held, with nothing new pressed. The best guess for a step that hasn't arrived yet. */
export const stillHeld = (bits: InputBits): InputBits => bits & HELD;
/** Only what is new in this step. */
export const justPressed = (bits: InputBits): InputBits => bits & ~HELD;

const LEFTS = 1 | (1 << COUNT);
/** The same keys on a mat that is turned round: left is right, and right is left. */
export const turnRound = (bits: InputBits): InputBits =>
  (bits & ~(LEFTS | (LEFTS << 1))) | ((bits & LEFTS) << 1) | ((bits >> 1) & LEFTS);

/** Input made by hand, for whoever plays without a keyboard. */
export const bitsFor = (held: readonly Action[], pressed: readonly Action[] = []): InputBits =>
  held.reduce((bits, action) => bits | bitOf(action), 0) |
  pressed.reduce((bits, action) => bits | bitOf(action) | (bitOf(action) << COUNT), 0);

/** Asks for something from the bag, by its place in it. */
export const swapTo = (place: number): InputBits => (place + 2) << SWAP;
/** Asks for the technique that is on no list. */
export const askForTrance: InputBits = TRANCE;

/** What he wants to do next. */
export type Wish = Button | "special1" | "special2" | "special3" | "throw" | "super";

/** How long a press still counts, in steps, so pressing a little early works. */
const PATIENCE = 10;
/** And for the technique that is on no list. It waits until he is on his feet again. */
const LONG_PATIENCE = 90;
/** Light punch and light kick within this many steps are a throw. */
const TOGETHER = 4;
/** The longest a direction may take in the middle of a command, and the longest pause before the button. */
const SLOWEST = 13;
/** Two taps this close together are a dash. */
const DOUBLE_TAP = 15;

const NEVER = -999;

/** Directions as on a number pad: 5 is the middle, 6 is ahead and 2 is down. A corner may be cut. */
const DRAWN: Record<Motion | "super", readonly (readonly number[])[]> = {
  "236": [
    [2, 3, 6],
    [2, 6],
  ],
  "214": [
    [2, 1, 4],
    [2, 4],
  ],
  "623": [
    [6, 2, 3],
    [6, 3, 2, 3],
  ],
  super: [
    [2, 3, 6, 2, 3, 6],
    [2, 6, 2, 6],
  ],
};

/** The same direction for somebody who faces the other way. */
const mirrored = (pad: number) => (pad % 3 === 1 ? pad + 2 : pad % 3 === 0 ? pad - 2 : pad);

/** What a player holds down in the fight, and what he asked for a moment ago. */
export class Input {
  readonly held = none(false);
  /** The next thing he wants to do, and the steps for which it still counts. */
  wish: Wish | null = null;
  private wishFor = 0;
  /** Steps in which he still wants to jump. */
  private jumpFor = 0;
  private tranceFor = 0;
  /** The way he wants to dash, for as many steps: -1 is left, 1 is right. */
  private dashTo = 0;
  private dashFor = 0;

  private clock = 0;
  /** Where the stick has been, newest last: the step in which it got there, times ten, plus the direction. */
  private readonly trail: number[] = [];
  /** When he pressed the two light buttons. */
  private punchedAt = NEVER;
  private kickedAt = 2 * NEVER;

  /** -1 is left, 1 is right. */
  get direction() {
    return (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0);
  }

  hold(bits: InputBits) {
    this.clock++;
    ACTIONS.forEach((action, i) => (this.held[action] = !!(bits & (1 << i))));
    const { trail, held } = this;
    const pad = 5 + this.direction + (held.up ? 3 : held.down ? -3 : 0);
    if (trail.length && trail[trail.length - 1] % 10 === pad) return;
    trail.push(this.clock * 10 + pad);
    if (trail.length > 14) trail.shift();
    this.noticeDash();
  }

  /** Whether he asks for the technique that is on no list. */
  static trance(bits: InputBits) {
    return (bits & TRANCE) !== 0;
  }

  /** Every press in these bits. */
  static pressed(bits: InputBits) {
    return ACTIONS.filter((_, i) => bits & (1 << (i + COUNT)));
  }

  /** What he wants from his bag: a place in it, "next", or nothing. */
  static swap(bits: InputBits): number | "next" | null {
    const asked = (bits >> SWAP) & 7;
    return asked === 0 ? null : asked === 1 ? "next" : asked - 2;
  }

  /* ---------------- wishes ---------------- */

  want(wish: Wish) {
    this.wish = wish;
    this.wishFor = wish === "super" ? PATIENCE + 4 : PATIENCE;
  }

  /** Keeps the wish alive for one more step. */
  waitABit() {
    if (this.wish) this.wishFor = Math.max(this.wishFor, 2);
  }

  /** Takes the wish, whatever becomes of it. */
  takeWish() {
    const { wish } = this;
    this.wish = null;
    return wish;
  }

  wantToJump() {
    this.jumpFor = PATIENCE;
  }

  wantTrance() {
    this.tranceFor = LONG_PATIENCE;
  }

  get wantsTrance() {
    return this.tranceFor > 0;
  }

  /** Holding up jumps again and again. */
  takeJump() {
    const jumps = this.jumpFor > 0 || this.held.up;
    this.jumpFor = 0;
    return jumps;
  }

  /** Returns the way he wants to dash, or 0. */
  takeDash() {
    const { dashTo } = this;
    this.dashTo = 0;
    return dashTo;
  }

  private noticeDash() {
    const { trail } = this;
    const [first, middle, last] = trail.slice(-3);
    const pad = last % 10;
    if ((pad !== 4 && pad !== 6) || first % 10 !== pad || middle % 10 !== 5) return;
    if ((last - first) / 10 > DOUBLE_TAP) return;
    this.dashTo = pad - 5;
    this.dashFor = 6;
  }

  /** Light punch and light kick at the same time are a throw. */
  bothLights(button: Button) {
    if (button === "lightPunch") this.punchedAt = this.clock;
    else if (button === "lightKick") this.kickedAt = this.clock;
    else return false;
    const together = Math.abs(this.punchedAt - this.kickedAt) < TOGETHER;
    if (together) this.punchedAt = NEVER;
    return together;
  }

  /** Whether the stick has just drawn a command, for somebody who faces this way. */
  drew(command: Motion | "super", facing: Facing) {
    return DRAWN[command].some((way) => this.follows(way, facing));
  }

  /** Looks back along the trail for each direction, the last one first. */
  private follows(way: readonly number[], facing: Facing) {
    const { trail } = this;
    let i = trail.length - 1;
    let end = this.clock;
    let latest = this.clock;
    for (let step = way.length - 1; step >= 0; step--) {
      for (; ; i--) {
        if (i < 0 || latest - end > SLOWEST) return false;
        const pad = trail[i] % 10;
        if ((facing > 0 ? pad : mirrored(pad)) === way[step]) break;
        end = Math.floor(trail[i] / 10);
      }
      const began = Math.floor(trail[i] / 10);
      // he can take his time only over the first direction
      if (step > 0 && end - began > SLOWEST) return false;
      latest = end = began;
      i--;
    }
    return true;
  }

  /** The stick starts from scratch, so one command isn't read twice. */
  wipeTrail() {
    this.trail.length = 0;
  }

  /* ---------------- time ---------------- */

  step() {
    if (this.wishFor > 0 && --this.wishFor === 0) this.wish = null;
    if (this.jumpFor > 0) this.jumpFor--;
    if (this.tranceFor > 0) this.tranceFor--;
    if (this.dashFor > 0 && --this.dashFor === 0) this.dashTo = 0;
  }

  forget() {
    this.wish = null;
    this.wishFor = this.jumpFor = this.tranceFor = this.dashFor = this.dashTo = 0;
    this.trail.length = 0;
    for (const action of ACTIONS) this.held[action] = false;
  }
}

function none<T>(value: T) {
  return Object.fromEntries(ACTIONS.map((action) => [action, value])) as Record<Action, T>;
}

/** Collects key presses and touches until the next step takes them. */
export class Controls {
  /** Every key or finger that holds an action down, so letting go of one doesn't let go of the other. */
  private readonly sources = new Map<Action, Set<string>>();
  private pressed = 0;
  private swap = 0;
  private trance = false;

  constructor(private readonly onChange: (action: Action, held: boolean) => void) {}

  press(action: Action, source: string) {
    const sources = this.sources.get(action) ?? new Set();
    this.sources.set(action, sources.add(source));
    this.pressed |= bitOf(action);
    this.onChange(action, true);
  }

  release(action: Action, source: string) {
    const sources = this.sources.get(action);
    sources?.delete(source);
    if (!sources?.size) this.onChange(action, false);
  }

  /** @param place in his bag; without it, the next thing */
  askFor(place?: number) {
    this.swap = place === undefined ? 1 : place + 2;
  }

  askForTrance() {
    this.trance = true;
  }

  /** Lets go of everything. */
  letGo() {
    this.pressed = 0;
    this.swap = 0;
    this.trance = false;
    for (const action of ACTIONS) {
      this.sources.get(action)?.clear();
      this.onChange(action, false);
    }
  }

  /** Everything since the last step. */
  take(): InputBits {
    let bits = (this.pressed << COUNT) | (this.swap << SWAP) | (this.trance ? TRANCE : 0);
    for (const action of ACTIONS) if (this.sources.get(action)?.size) bits |= bitOf(action);
    this.pressed = 0;
    this.swap = 0;
    this.trance = false;
    return bits;
  }
}
