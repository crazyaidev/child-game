/** The eight great names of Chinese martial arts. */
export type MasterId =
  "zhang" | "yim" | "wusong" | "yanqing" | "hung" | "fong" | "fang" | "wanglang";
export type FighterId = MasterId | "grownup" | "kid";

/** What beginners practise with. */
export type PracticeGearId = "stick" | "staff" | "shield" | "ropeball" | "bags" | "fan";
export type GrownupGearId = "pan" | "bat" | "sledge" | "tape" | "paint" | "foam";
export type GearId = PracticeGearId | GrownupGearId;

export type KidOutfitId = "bear" | "dojo" | "bee" | "dino" | "hero" | "moon" | "king";
export type GrownupOutfitId =
  "tee" | "slugger" | "builder" | "biker" | "captain" | "astro" | "champ";
/** Every master has the clothes he is known for, and the same cut in a second dye. */
export type MasterOutfitId = MasterId | `${MasterId}2`;
export type OutfitId = MasterOutfitId | KidOutfitId | GrownupOutfitId;

/** Anything the shop sells. */
export type ItemId = GearId | OutfitId;
export type ShopTab = "gear" | "outfits";

/** 0 easy, 1 normal, 2 hard, 3 expert. */
export type LevelIndex = 0 | 1 | 2 | 3;

/** The four attack buttons. */
export type Button = "lightPunch" | "heavyPunch" | "lightKick" | "heavyKick";
/** What a player can hold down or press, on a keyboard, a controller or a touch screen. */
export type Action = "left" | "right" | "up" | "down" | Button | "special" | "throw" | "super";

/** Alone against the wooden men, two against them, or two against each other. A master at the computer counts as somebody. */
export type Mode = "solo" | "team" | "versus";

/** Where they fight. */
export type StageId = "temple" | "bamboo" | "hall";

/**
 * "point" is the end of a round between two players, and "over" the end of their match. In "select" and "shop" one
 * fighter shows what he can do.
 */
export type Phase =
  "load" | "title" | "select" | "intro" | "fight" | "ko" | "lost" | "point" | "over" | "shop";

/** What the big words are about, which picks how they look. */
export type Tone = "go" | "won" | "lost" | "super";

/** 1 is facing right, -1 is facing left. */
export type Facing = 1 | -1;

export type Range = readonly [from: number, to: number];
export type Triple = readonly [number, number, number];
