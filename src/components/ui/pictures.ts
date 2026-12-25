import type { CSSProperties } from "react";
import { OUTFIT_IDS } from "@/game/data/outfits";
import { ITEM_IDS } from "@/game/save";
import type { ItemId, OutfitId } from "@/game/types";
import type { Mood } from "@/game/ui-state";

/* Two pictures hold everything: assets/shop.webp has one column for each item, assets/faces.webp has a row for each outfit. */

const MOODS: readonly Mood[] = ["calm", "hurt", "laughing", "tired"];
const share = (index: number, count: number) => `${(index * 100) / (count - 1)}%`;

export const itemPicture = (id: ItemId): CSSProperties => ({
  backgroundPosition: `${share(ITEM_IDS.indexOf(id), ITEM_IDS.length)} 0`,
});

export const portrait = (outfit: OutfitId, mood: Mood = "calm"): CSSProperties => ({
  backgroundPosition: `${share(MOODS.indexOf(mood), MOODS.length)} ${share(OUTFIT_IDS.indexOf(outfit), OUTFIT_IDS.length)}`,
});
