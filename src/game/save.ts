import { FIGHTER_IDS, FIGHTERS, MASTER_IDS } from "./data/fighters";
import { GEAR } from "./data/gear";
import { isLevel } from "./data/levels";
import { OUTFITS } from "./data/outfits";
import { clamp } from "./math";
import type { FighterId, GearId, ItemId, LevelIndex, MasterId, OutfitId } from "./types";

const KEY = "eight-masters";
/** What the game was called at first. Credits and purchases from then still count. */
const OLD_KEY = "bear-hoodie-brawl";
const BEST_TIME_KEY = `${KEY}:best-time`;
/** Practice gear that has taken the place of a toy. Whoever had bought the toy now owns this. */
const INSTEAD_OF: Partial<Record<ItemId, string>> = {
  stick: "pillow",
  staff: "noodle",
  shield: "hammer",
  ropeball: "yoyo",
  bags: "balloon",
  fan: "bubble",
};
/** Credits everybody starts with. */
const GIFT = 60;
/** How much gear fits in his bag. */
export const BAG_SIZE = 3;

export const ITEMS = { ...GEAR, ...OUTFITS };
export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];
export const isGear = (id: ItemId): id is GearId => id in GEAR;

/** What is kept between visits, in this browser. It is never changed in place. */
export interface Save {
  readonly earned: number;
  /** What was paid for each thing he owns. */
  readonly paid: Readonly<Partial<Record<ItemId, number>>>;
  readonly kit: Readonly<
    Record<FighterId, { readonly carries: readonly GearId[]; readonly wears: OutfitId }>
  >;
  readonly fighter: FighterId;
  readonly level: LevelIndex;
  /** The masters he has beaten, and the hardest level he did it on. */
  readonly seals: Readonly<Partial<Record<MasterId, LevelIndex>>>;
  /** What a friend sees when you play online. It can be empty. */
  readonly name: string;
}

export const NEW_SAVE: Save = {
  earned: 0,
  paid: {},
  kit: Object.fromEntries(
    FIGHTER_IDS.map((id) => [id, { carries: [], wears: FIGHTERS[id].ownClothes }]),
  ) as unknown as Save["kit"],
  fighter: "fong",
  level: 1,
  seals: {},
  name: "",
};

export const creditsOf = (save: Save) =>
  Math.max(0, GIFT + save.earned - Object.values(save.paid).reduce((sum, paid) => sum + paid, 0));

export const owns = (save: Save, id: ItemId) => !ITEMS[id].price || id in save.paid;

/** Stamps a master's seal, unless he has already been beaten on a harder level. */
export const withSeal = (save: Save, id: MasterId, level: LevelIndex): Save =>
  (save.seals[id] ?? -1) >= level ? save : { ...save, seals: { ...save.seals, [id]: level } };

/** Changes what one fighter carries or wears. */
export const withKit = (save: Save, id: FighterId, kit: Partial<Save["kit"][FighterId]>): Save => ({
  ...save,
  kit: { ...save.kit, [id]: { ...save.kit[id], ...kit } },
});

/* ---------------- storage ---------------- */

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const amount = (value: unknown, most: number) =>
  typeof value === "number" && Number.isFinite(value) ? clamp(Math.round(value), 0, most) : 0;

/** Whatever comes out of storage is checked before the game believes it. */
export function readSave(value: unknown): Save {
  if (!isRecord(value)) return NEW_SAVE;
  const paidBefore = isRecord(value.paid) ? value.paid : {};
  const paid: Partial<Record<ItemId, number>> = {};
  for (const id of ITEM_IDS) {
    const { price } = ITEMS[id];
    const bought = [id, INSTEAD_OF[id] ?? id].find((name) => Object.hasOwn(paidBefore, name));
    if (price && bought) paid[id] = amount(paidBefore[bought], price);
  }

  const kits = isRecord(value.kit) ? value.kit : {};
  const kit = { ...NEW_SAVE.kit };
  for (const fighter of FIGHTER_IDS) {
    const stored = isRecord(kits[fighter]) ? kits[fighter] : {};
    const listed: unknown[] = Array.isArray(stored.carries) ? stored.carries : [];
    const carries = (Object.keys(GEAR) as GearId[])
      .filter((id) => GEAR[id].owner === fighter && id in paid && listed.includes(id))
      .sort((a, b) => listed.indexOf(a) - listed.indexOf(b))
      .slice(0, BAG_SIZE);
    const wears = (Object.keys(OUTFITS) as OutfitId[]).find(
      (id) =>
        id === stored.wears && OUTFITS[id].owner === fighter && (!OUTFITS[id].price || id in paid),
    );
    kit[fighter] = { carries, wears: wears ?? NEW_SAVE.kit[fighter].wears };
  }

  const stamped = isRecord(value.seals) ? value.seals : {};
  const seals: Partial<Record<MasterId, LevelIndex>> = {};
  for (const id of MASTER_IDS) {
    const level = stamped[id];
    if (isLevel(level)) seals[id] = level;
  }

  return {
    earned: amount(value.earned, 1e7),
    paid,
    kit,
    fighter: FIGHTER_IDS.find((id) => id === value.fighter) ?? NEW_SAVE.fighter,
    level: isLevel(value.level) ? value.level : NEW_SAVE.level,
    seals,
    name: typeof value.name === "string" ? value.name.slice(0, 40) : "",
  };
}

/* Storage can be full or switched off. The game goes on without it. */

export function loadSave(): Save {
  try {
    const kept = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY);
    return readSave(JSON.parse(kept ?? "null"));
  } catch {
    return NEW_SAVE;
  }
}

export function storeSave(save: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {}
}

/** The fastest win over all three wooden men, in seconds. Stores `time` if it is the new best. */
export function bestTime(time: number) {
  try {
    const best = Number(localStorage.getItem(BEST_TIME_KEY)) || Infinity;
    if (time < best) localStorage.setItem(BEST_TIME_KEY, String(time));
    return Math.min(time, best);
  } catch {
    return time;
  }
}
