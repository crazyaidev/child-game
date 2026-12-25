import type { Action } from "@/game/types";
import type { Device } from "@/game/ui-state";

type Button = Exclude<Action, "left" | "right" | "up" | "down"> | "swap";

/** What is written on the button for each action. */
export const LABELS: Record<Device, Record<Button, string>> = {
  keys: {
    lightPunch: "U",
    heavyPunch: "I",
    lightKick: "J",
    heavyKick: "K",
    special: "L",
    throw: "O",
    super: "Space",
    swap: "Q",
  },
  pad: {
    lightPunch: "X",
    heavyPunch: "Y",
    lightKick: "A",
    heavyKick: "B",
    special: "RB",
    throw: "LB",
    super: "RT",
    swap: "LT",
  },
  touch: {
    lightPunch: "Punch",
    heavyPunch: "Big punch",
    lightKick: "Kick",
    heavyKick: "Big kick",
    special: "Special",
    throw: "Throw",
    super: "Super",
    swap: "Swap",
  },
};

/** For somebody who faces right: ahead, back, up and down. */
export const STICK: Record<Device, Record<"ahead" | "back" | "up" | "down", string>> = {
  keys: { ahead: "D", back: "A", up: "W", down: "S" },
  pad: { ahead: "Right", back: "Left", up: "Up", down: "Down" },
  touch: { ahead: "Right", back: "Left", up: "Up", down: "Down" },
};
