import { freeze } from "../sim/state";
import type { LevelIndex } from "../types";

/** How hard the wooden men try. Most values multiply their own. The masters have their own numbers in sim/rival.ts. */
export interface Level {
  name: string;
  note: string;
  hp: number;
  damage: number;
  /** Pause between ideas. */
  pause: number;
  /** Frames later (or, below zero, sooner) that they notice an attack. */
  reaction: number;
  guard: number;
  /** How well they learn what you lean on. */
  learning: number;
  nerve: number;
  /** Share of the wind-up they skip. */
  quickness: number;
  /** Chance of a second attack straight after the first. */
  followUp: number;
  /** Chance of stepping out of a swing. */
  dodge: number;
  /** Chance of answering a jump. */
  antiAir: number;
  walk: number;
  comboLimit: number;
  /** Share of health below which they get angry. */
  angryBelow: number;
  /** What a win pays, compared with Normal. */
  pay: number;
}

export const LEVELS: readonly Level[] = freeze([
  {
    name: "Easy",
    note: "They take their time. Wins pay a little less.",
    hp: 1,
    damage: 0.9,
    pause: 1.1,
    reaction: 2,
    guard: 0.9,
    learning: 0.8,
    nerve: 0.85,
    quickness: 0,
    followUp: 0,
    dodge: 0,
    antiAir: 0,
    walk: 1,
    comboLimit: 1,
    angryBelow: 0.35,
    pay: 0.7,
  },
  {
    name: "Normal",
    note: "They guard, hit back and follow up.",
    hp: 1.3,
    damage: 1.25,
    pause: 0.72,
    reaction: 0,
    guard: 1.3,
    learning: 1.1,
    nerve: 1.15,
    quickness: 0.12,
    followUp: 0.32,
    dodge: 0.1,
    antiAir: 0.2,
    walk: 1.1,
    comboLimit: 0,
    angryBelow: 0.42,
    pay: 1,
  },
  {
    name: "Hard",
    note: "They chain attacks and dodge yours. Wins pay 1.5 times as much.",
    hp: 1.48,
    damage: 1.5,
    pause: 0.48,
    reaction: -2,
    guard: 1.7,
    learning: 1.4,
    nerve: 1.3,
    quickness: 0.22,
    followUp: 0.55,
    dodge: 0.22,
    antiAir: 0.42,
    walk: 1.2,
    comboLimit: -1,
    angryBelow: 0.5,
    pay: 1.5,
  },
  {
    name: "Expert",
    note: "They leave no time to breathe. Wins pay 2.2 times as much.",
    hp: 1.65,
    damage: 1.8,
    pause: 0.3,
    reaction: -4,
    guard: 2.1,
    learning: 1.7,
    nerve: 1.4,
    quickness: 0.3,
    followUp: 0.75,
    dodge: 0.32,
    antiAir: 0.62,
    walk: 1.3,
    comboLimit: -1,
    angryBelow: 0.6,
    pay: 2.2,
  },
]);

export const isLevel = (value: unknown): value is LevelIndex =>
  value === 0 || value === 1 || value === 2 || value === 3;
