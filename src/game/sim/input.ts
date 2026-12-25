import type { Action } from "../types";

export const ACTIONS: readonly Action[] = [
  "left",
  "right",
  "up",
  "down",
  "punch",
  "kick",
  "block",
  "super",
];

const bitOf = (action: Action) => 1 << ACTIONS.indexOf(action);

/**
 * What one player does in one step, packed into a number that is cheap to send. Bits 0 to 7 are the actions he holds
 * down, bits 8 to 15 the ones he has just pressed, and the three after that ask for something from his bag:
 * 1 is the next thing, from 2 on it is a place in the bag.
 */
export type InputBits = number;

const PRESSED = 8;
const SWAP = 16;

/** The same keys still held, with nothing new pressed. The best guess for a step that hasn't arrived yet. */
export const stillHeld = (bits: InputBits): InputBits => bits & 0xff;

/** The same keys on a mat that is turned round: left is right, and right is left. */
export const turnRound = (bits: InputBits): InputBits =>
  (bits & ~0x0303) | ((bits & 0x0101) << 1) | ((bits & 0x0202) >> 1);

/** What a player holds down in the fight, and what he asked for a moment ago. */
export class Input {
  readonly held = none(false);
  /** Steps left in which a press still counts, so pressing a little early works. */
  readonly asked = none(0);

  /** -1 is left, 1 is right. */
  get direction() {
    return (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0);
  }

  hold(bits: InputBits) {
    for (const action of ACTIONS) this.held[action] = !!(bits & bitOf(action));
  }

  /** Every press in these bits counts for a moment. */
  static pressed(bits: InputBits) {
    return ACTIONS.filter((action) => bits & (bitOf(action) << PRESSED));
  }

  /** What he wants from his bag: a place in it, "next", or nothing. */
  static swap(bits: InputBits): number | "next" | null {
    const asked = (bits >> SWAP) & 7;
    return asked === 0 ? null : asked === 1 ? "next" : asked - 2;
  }

  ask(action: Action) {
    this.asked[action] = action === "super" ? 14 : 11;
  }

  step() {
    for (const action of ACTIONS) if (this.asked[action] > 0) this.asked[action]--;
  }

  forget() {
    for (const action of ACTIONS) {
      this.asked[action] = 0;
      this.held[action] = false;
    }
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

  /** Lets go of everything. */
  letGo() {
    this.pressed = 0;
    this.swap = 0;
    for (const action of ACTIONS) {
      this.sources.get(action)?.clear();
      this.onChange(action, false);
    }
  }

  /** Everything since the last step. */
  take(): InputBits {
    let bits = (this.pressed << PRESSED) | (this.swap << SWAP);
    for (const action of ACTIONS) if (this.sources.get(action)?.size) bits |= bitOf(action);
    this.pressed = 0;
    this.swap = 0;
    return bits;
  }
}
