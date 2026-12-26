import { FIGHTER_IDS, FIGHTERS } from "../data/fighters";
import { GEAR } from "../data/gear";
import { isLevel } from "../data/levels";
import { OUTFITS } from "../data/outfits";
import { BAG_SIZE, isRecord } from "../save";
import type { FighterId, GearId, LevelIndex, OutfitId } from "../types";

/* Everything two browsers say to each other, apart from the steps of a match. */

export type OnlineMode = "versus" | "team";

/** Who plays, and with what. */
export interface Contestant {
  /** Empty when he didn't give one. */
  name: string;
  fighter: FighterId;
  outfit: OutfitId;
  /** Only for fights against the wooden men. */
  gear: readonly GearId[];
}

/** One of the two places in a room. */
export interface Seat extends Contestant {
  ready: boolean;
  /** He has paused, or looks at another page. */
  away: boolean;
  /** The fighters his browser has downloaded. */
  loaded: readonly FighterId[];
}

/** What the host decides for both. */
export interface Settings {
  mode: OnlineMode;
  level: LevelIndex;
}

/** Everything a match depends on, so both browsers begin with the same. */
export interface Start extends Settings {
  /** Counts the matches of two friends. */
  match: number;
  seed: number;
  round: number;
  wins: readonly [number, number];
  /** The host first. */
  players: readonly [Contestant, Contestant];
  /** Who knows the technique that is on no list, in the same order. */
  gifted: readonly [boolean, boolean];
}

export type Message =
  | { type: "hello"; rules: number }
  | { type: "seat"; seat: Seat }
  | { type: "settings"; settings: Settings }
  | { type: "start"; start: Start }
  /** Somebody signs the ticket for this connection, see `secret/gift.ts`. */
  | { type: "proof"; proof: string }
  /** The other browser has checked it. */
  | { type: "proven" }
  | { type: "bye" };

export const NAME_LENGTH = 12;
/** One line, without anything strange in it. */
export const cleanName = (name: string) =>
  [...name.replace(/[\p{C}\p{Z}]+/gu, " ").trimStart()].slice(0, NAME_LENGTH).join("");

/* ---------------- reading what arrives ---------------- */

/** The other browser may run anything, so nothing it says is taken for granted. `null` is nonsense. */
export function readMessage(value: unknown): Message | null {
  if (!isRecord(value)) return null;
  switch (value.type) {
    case "hello":
      return { type: "hello", rules: Number(value.rules) };
    case "seat": {
      const seat = readSeat(value.seat);
      return seat && { type: "seat", seat };
    }
    case "settings": {
      const settings = readSettings(value.settings);
      return settings && { type: "settings", settings };
    }
    case "start": {
      const start = readStart(value.start);
      return start && { type: "start", start };
    }
    case "proof":
      return { type: "proof", proof: String(value.proof).slice(0, 200) };
    case "proven":
    case "bye":
      return { type: value.type };
  }
  return null;
}

const isFighter = (value: unknown): value is FighterId => FIGHTER_IDS.includes(value as FighterId);
const isCount = (value: unknown, most: number): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= most;
const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function readContestant(value: unknown): Contestant | null {
  if (!isRecord(value) || !isFighter(value.fighter)) return null;
  const { fighter } = value;
  const outfit = String(value.outfit) as OutfitId;
  const gear = listOf(value.gear)
    .map((id) => String(id) as GearId)
    .filter((id, i, all) => Object.hasOwn(GEAR, id) && all.indexOf(id) === i)
    .filter((id) => GEAR[id].owner === fighter);
  return {
    name: typeof value.name === "string" ? cleanName(value.name).trim() : "",
    fighter,
    outfit:
      Object.hasOwn(OUTFITS, outfit) && OUTFITS[outfit].owner === fighter
        ? outfit
        : FIGHTERS[fighter].ownClothes,
    gear: gear.slice(0, BAG_SIZE),
  };
}

function readSeat(value: unknown): Seat | null {
  const contestant = readContestant(value);
  if (!contestant || !isRecord(value)) return null;
  return {
    ...contestant,
    ready: value.ready === true,
    away: value.away === true,
    loaded: listOf(value.loaded).filter(isFighter),
  };
}

function readSettings(value: unknown): Settings | null {
  if (!isRecord(value) || !isLevel(value.level)) return null;
  if (value.mode !== "versus" && value.mode !== "team") return null;
  return { mode: value.mode, level: value.level };
}

function readStart(value: unknown): Start | null {
  const settings = readSettings(value);
  if (!settings || !isRecord(value)) return null;
  const { match, seed, round } = value;
  const [host, guest] = listOf(value.players).map(readContestant);
  const [ours, theirs] = listOf(value.wins);
  const [first, second] = listOf(value.gifted);
  if (!host || !guest || !isCount(match, 1e6) || !isCount(seed, 0x7fffffff)) return null;
  if (!isCount(round, settings.mode === "team" ? 2 : 99)) return null;
  if (!isCount(ours, 1) || !isCount(theirs, 1)) return null;
  return {
    ...settings,
    match,
    seed,
    round,
    wins: [ours, theirs],
    players: [host, guest],
    gifted: [first === true, second === true],
  };
}
