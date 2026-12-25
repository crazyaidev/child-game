import type { Action } from "./types";

/** Buttons by their number on a standard controller. */
const BUTTONS: Partial<Record<number, Action>> = {
  0: "lightKick",
  1: "heavyKick",
  2: "lightPunch",
  3: "heavyPunch",
  4: "throw",
  5: "special",
  7: "super",
  12: "up",
  13: "down",
  14: "left",
  15: "right",
};
const SWAP = 6;
const START = 9;
/** In a menu: the lower button picks, the right one goes back. */
const PICK = 0;
const BACK = 1;
/** How far the stick has to go before it counts. */
const TILT = 0.45;
/** Holding a direction in a menu goes on from button to button, after so many milliseconds. */
const REPEAT = { first: 380, then: 140 };

const ARROWS = {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
} as const;
type Way = keyof typeof ARROWS;
const WAYS = Object.keys(ARROWS) as Way[];

export interface PadHandlers {
  /** A fight is on, so the buttons belong to the fighter. */
  playing(): boolean;
  press(action: Action, source: string): void;
  release(action: Action, source: string): void;
  swap(): void;
  /** Pauses, goes on, or leaves the menu that is open. */
  escape(): void;
  skip(): void;
}

/** Game controllers. Browsers don't say when a button is pressed, so somebody has to look before every picture. */
export class Gamepads {
  /** What was down the last time, for each controller. */
  private readonly before = new Map<number, ReadonlySet<string>>();
  private readonly repeatAt = new Map<string, number>();

  constructor(private readonly handlers: PadHandlers) {}

  look(now: number) {
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad?.connected || pad.mapping !== "standard") continue;
      const down = readPad(pad);
      const before = this.before.get(pad.index) ?? new Set();
      this.before.set(pad.index, down);
      const source = `pad${pad.index}`;
      const fresh = [...down].filter((key) => !before.has(key));
      const gone = [...before].filter((key) => !down.has(key));
      for (const key of gone) if (isAction(key)) this.handlers.release(key, source);
      if (this.handlers.playing()) this.fight(fresh, source);
      else this.browse(fresh, down, now);
    }
  }

  private fight(fresh: readonly string[], source: string) {
    for (const key of fresh) {
      if (key === "start") this.handlers.escape();
      else if (key === "swap") this.handlers.swap();
      else if (isAction(key)) this.handlers.press(key, source);
    }
  }

  /** In the menus it moves the focus about, just as the keyboard does. */
  private browse(fresh: readonly string[], down: ReadonlySet<string>, now: number) {
    if (fresh.length) this.handlers.skip();
    for (const way of WAYS) {
      if (fresh.includes(way)) this.repeatAt.set(way, now + REPEAT.first);
      else if (!down.has(way) || now < (this.repeatAt.get(way) ?? Infinity)) continue;
      else this.repeatAt.set(way, now + REPEAT.then);
      moveFocus(way);
    }
    if (fresh.includes(BUTTONS[PICK]!)) pickFocused();
    if (fresh.includes(BUTTONS[BACK]!) || fresh.includes("start")) goBack();
  }
}

const isAction = (key: string): key is Action => key !== "swap" && key !== "start";

function readPad({ buttons, axes }: Gamepad) {
  const down = new Set<string>();
  buttons.forEach(({ pressed }, i) => {
    const action = BUTTONS[i];
    if (!pressed) return;
    if (action) down.add(action);
    if (i === SWAP) down.add("swap");
    if (i === START) down.add("start");
  });
  const [x = 0, y = 0] = axes;
  if (x < -TILT) down.add("left");
  if (x > TILT) down.add("right");
  if (y < -TILT) down.add("up");
  if (y > TILT) down.add("down");
  return down;
}

/* ---------------- menus ---------------- */

const FOCUSABLE = "button:not([disabled]), input, [tabindex='0']";

const visible = () =>
  [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) => element.offsetParent && element.tabIndex >= 0,
  );

/** To the closest thing in that direction. Groups that listen to the arrow keys move by themselves. */
function moveFocus(way: Way) {
  const from = document.activeElement;
  const all = visible();
  if (!(from instanceof HTMLElement) || !all.includes(from)) {
    all[0]?.focus();
    return;
  }
  const event = new KeyboardEvent("keydown", {
    key: ARROWS[way],
    code: ARROWS[way],
    bubbles: true,
    cancelable: true,
  });
  from.dispatchEvent(event);
  if (document.activeElement !== from) return;
  const here = middleOf(from);
  const ahead = (element: HTMLElement) => {
    const there = middleOf(element);
    const [dx, dy] = [there.x - here.x, there.y - here.y];
    const along = { up: -dy, down: dy, left: -dx, right: dx }[way];
    const across = way === "up" || way === "down" ? Math.abs(dx) : Math.abs(dy);
    return along > 4 ? along + 2.5 * across : Infinity;
  };
  const [best] = all
    .filter((element) => element !== from)
    .map((element) => ({ element, distance: ahead(element) }))
    .filter(({ distance }) => distance < Infinity)
    .sort((a, b) => a.distance - b.distance);
  best?.element.focus();
}

function middleOf(element: HTMLElement) {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}

function pickFocused() {
  const { activeElement } = document;
  if (activeElement instanceof HTMLElement && activeElement !== document.body)
    activeElement.click();
  else visible()[0]?.focus();
}

/** Whatever closes the menu that is open: its back button, or the Escape key. */
function goBack() {
  const back = document.querySelector<HTMLElement>("button[aria-label='Back']");
  if (back) back.click();
  else window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape" }));
}
