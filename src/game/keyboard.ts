import type { Combination } from "./secret/combination";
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
  KeyU: "lightPunch",
  KeyI: "heavyPunch",
  KeyJ: "lightKick",
  KeyK: "heavyKick",
  KeyL: "special",
  KeyO: "throw",
  Space: "super",
  // the same for the left hand, with the right one on the arrows
  KeyZ: "lightPunch",
  KeyX: "heavyPunch",
  KeyC: "lightKick",
  KeyV: "heavyKick",
  KeyF: "special",
  KeyG: "throw",
};

export interface KeyHandlers {
  /** What somebody has to press for the technique that is on no list, if he knows it. */
  combination: Combination | null;
  /** He has pressed it. */
  trance(): void;
  /** A fight is on, so the keys belong to the fighter. */
  playing(): boolean;
  press(action: Action, source: string): void;
  release(action: Action, source: string): void;
  /** Takes the next thing out of his bag, or the one at a place in it. */
  swap(place?: number): void;
  swapReleased(): void;
  toggleSound(): void;
  /** Pauses, goes on, or leaves the menu that is open. */
  escape(): void;
  /** Something was pressed while no fight is on. */
  skip(): void;
  /** The page lost the keyboard, or went out of sight. */
  leave(hidden: boolean): void;
  /** The page can be seen again. */
  back(): void;
}

/** Somebody is writing his name or a code. */
const isWriting = ({ target }: Event) => target instanceof HTMLInputElement;

/** Listens to the keyboard until `signal` says stop. */
export function listenToKeys(handlers: KeyHandlers, signal: AbortSignal) {
  const { combination } = handlers;
  window.addEventListener(
    "keydown",
    (event) => {
      if (combination && !isWriting(event) && takesPart(event, combination)) return;
      if (event.altKey) return;
      // with these two held down, a key belongs to the browser, unless the combination needs them
      if ((event.ctrlKey || event.metaKey) && !(combination && handlers.playing())) return;
      const { code, repeat } = event;
      if (isWriting(event) && code !== "Escape") return;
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
        if (!repeat) handlers.skip();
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
  /** Returns whether the press has done its work. */
  function takesPart(event: KeyboardEvent, combination: Combination) {
    const complete = combination.press(event);
    if (!handlers.playing()) return false;
    if (!complete && !combination.owns(event)) return false;
    // or the browser would do something of its own with it
    event.preventDefault();
    if (complete) handlers.trance();
    return true;
  }

  window.addEventListener(
    "keyup",
    (event) => {
      combination?.release(event);
      const { code } = event;
      const action = KEYS[code];
      if (action) handlers.release(action, code);
      if (code === "KeyQ") handlers.swapReleased();
    },
    { signal },
  );
  window.addEventListener(
    "blur",
    () => {
      combination?.forget();
      handlers.leave(false);
    },
    { signal },
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) handlers.leave(true);
      else handlers.back();
    },
    { signal },
  );
}
