import type { Action } from "./types";

const KEYS: Partial<Record<string, Action>> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  KeyJ: "punch",
  KeyZ: "punch",
  KeyK: "kick",
  KeyX: "kick",
  KeyL: "block",
  KeyC: "block",
  Space: "super",
  KeyV: "super",
};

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

const none = <T>(value: T) =>
  Object.fromEntries(ACTIONS.map((action) => [action, value])) as Record<Action, T>;

/** What the player holds down, and what he asked for a moment ago. */
export class Input {
  readonly held = none(false);
  /** Steps left in which a press still counts, so pressing a little early works. */
  readonly asked = none(0);
  /** Every key or finger that holds an action down, so letting go of one doesn't let go of the other. */
  private readonly sources = new Map<Action, Set<string>>();

  constructor(private readonly onChange: (action: Action, held: boolean) => void) {}

  /** -1 is left, 1 is right. */
  get direction() {
    return (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0);
  }

  press(action: Action, source: string) {
    const sources = this.sources.get(action) ?? new Set();
    this.sources.set(action, sources.add(source));
    this.held[action] = true;
    this.asked[action] = action === "super" ? 14 : 11;
    this.onChange(action, true);
  }

  release(action: Action, source: string) {
    const sources = this.sources.get(action);
    sources?.delete(source);
    this.held[action] = !!sources?.size;
    if (!this.held[action]) this.onChange(action, false);
  }

  step() {
    for (const action of ACTIONS) if (this.asked[action] > 0) this.asked[action]--;
  }

  /** Lets go of everything. */
  letGo() {
    for (const action of ACTIONS) {
      this.sources.get(action)?.clear();
      this.held[action] = false;
      this.onChange(action, false);
    }
  }

  forget() {
    for (const action of ACTIONS) this.asked[action] = 0;
  }
}

export interface KeyHandlers {
  /** A fight is on, so the keys belong to the fighter. */
  playing(): boolean;
  press(action: Action, source: string): void;
  release(action: Action, source: string): void;
  /** Takes the next thing out of his bag, or the one at a place in it. */
  swap(place?: number): void;
  swapReleased(): void;
  toggleSound(): void;
  /** Pauses, goes on, or leaves the shop. */
  escape(): void;
  /** The page lost the keyboard, or went out of sight. */
  leave(hidden: boolean): void;
}

/** Listens to the keyboard until `signal` says stop. */
export function listenToKeys(handlers: KeyHandlers, signal: AbortSignal) {
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const { code, repeat } = event;
      if (code === "KeyM") {
        if (!repeat) handlers.toggleSound();
        return;
      }
      if (code === "KeyP" || code === "Escape") {
        if (!repeat) handlers.escape();
        return;
      }
      const action = KEYS[code];
      if (!handlers.playing()) {
        // arrow keys shouldn't scroll the page behind a menu
        if (action && code.startsWith("Arrow")) event.preventDefault();
        return;
      }
      const place = /^(?:Digit|Numpad)([1-6])$/.exec(code);
      if (!action && !place && code !== "KeyQ") return;
      event.preventDefault();
      if (repeat) return;
      if (action) handlers.press(action, code);
      else handlers.swap(place ? Number(place[1]) - 1 : undefined);
    },
    { signal },
  );
  window.addEventListener(
    "keyup",
    ({ code }) => {
      const action = KEYS[code];
      if (action) handlers.release(action, code);
      if (code === "KeyQ") handlers.swapReleased();
    },
    { signal },
  );
  window.addEventListener("blur", () => handlers.leave(false), { signal });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) handlers.leave(true);
    },
    { signal },
  );
}
