export type FighterId = "kid" | "grownup";

export type KidGearId = "pillow" | "noodle" | "hammer" | "yoyo" | "balloon" | "bubble";
export type GrownupGearId = "pan" | "bat" | "sledge" | "tape" | "paint" | "foam";
export type GearId = KidGearId | GrownupGearId;

export type KidOutfitId = "bear" | "dojo" | "bee" | "dino" | "hero" | "moon" | "king";
export type GrownupOutfitId =
  "tee" | "slugger" | "builder" | "biker" | "captain" | "astro" | "champ";
export type OutfitId = KidOutfitId | GrownupOutfitId;

/** Anything the shop sells. */
export type ItemId = GearId | OutfitId;
export type ShopTab = "gear" | "outfits";

/** 0 easy, 1 normal, 2 hard, 3 expert. */
export type LevelIndex = 0 | 1 | 2 | 3;

/** What the player can ask for, from the keyboard or the touch buttons. */
export type Action = "left" | "right" | "up" | "down" | "punch" | "kick" | "block" | "super";

/** Alone, two against the robots, or two against each other. */
export type Mode = "solo" | "team" | "versus";

/** "point" is the end of a round between two players, and "over" the end of an online match. */
export type Phase =
  "load" | "title" | "intro" | "fight" | "ko" | "lost" | "point" | "over" | "shop";

/** What the big words are about, which picks their colour. */
export type Tone = "go" | "won" | "lost";

/** 1 is facing right, -1 is facing left. */
export type Facing = 1 | -1;

export type Range = readonly [from: number, to: number];
export type Triple = readonly [number, number, number];
