import { FIGHTER_IDS, FIGHTERS } from "./data/fighters";
import { GEAR } from "./data/gear";
import { isLevel } from "./data/levels";
import { OUTFITS } from "./data/outfits";
import { clamp } from "./math";
import type { FighterId, GearId, ItemId, LevelIndex, OutfitId } from "./types";

const KEY = "bear-hoodie-brawl";
const BEST_TIME_KEY = "bear-hoodie-brawl:best-time";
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
  /** What a friend sees when you play online. It can be empty. */
  readonly name: string;
}

export const NEW_SAVE: Save = {
  earned: 0,
  paid: {},
  kit: {
    kid: { carries: [], wears: FIGHTERS.kid.ownClothes },
    grownup: { carries: [], wears: FIGHTERS.grownup.ownClothes },
  },
  fighter: "kid",
  level: 1,
  name: "",
};

export const creditsOf = (save: Save) =>
  Math.max(0, GIFT + save.earned - Object.values(save.paid).reduce((sum, paid) => sum + paid, 0));

export const owns = (save: Save, id: ItemId) => !ITEMS[id].price || id in save.paid;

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
    if (price && Object.hasOwn(paidBefore, id)) paid[id] = amount(paidBefore[id], price);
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

  return {
    earned: amount(value.earned, 1e7),
    paid,
    kit,
    fighter: FIGHTER_IDS.find((id) => id === value.fighter) ?? NEW_SAVE.fighter,
    level: isLevel(value.level) ? value.level : NEW_SAVE.level,
    name: typeof value.name === "string" ? value.name.slice(0, 40) : "",
  };
}

/* Storage can be full or switched off. The game goes on without it. */

export function loadSave(): Save {
  try {
    return readSave(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    return NEW_SAVE;
  }
}

export function storeSave(save: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {}
}

/** The fastest win over all three robots, in seconds. Stores `time` if it is the new best. */
export function bestTime(time: number) {
  try {
    const best = Number(localStorage.getItem(BEST_TIME_KEY)) || Infinity;
    if (time < best) localStorage.setItem(BEST_TIME_KEY, String(time));
    return Math.min(time, best);
  } catch {
    return time;
  }
}
