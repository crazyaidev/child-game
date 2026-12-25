import astro from "@/assets/portraits/astro.webp";
import bear from "@/assets/portraits/bear.webp";
import bee from "@/assets/portraits/bee.webp";
import biker from "@/assets/portraits/biker.webp";
import boing from "@/assets/portraits/boing.webp";
import builder from "@/assets/portraits/builder.webp";
import captain from "@/assets/portraits/captain.webp";
import champ from "@/assets/portraits/champ.webp";
import clunk from "@/assets/portraits/clunk.webp";
import dino from "@/assets/portraits/dino.webp";
import dojo from "@/assets/portraits/dojo.webp";
import hero from "@/assets/portraits/hero.webp";
import king from "@/assets/portraits/king.webp";
import moon from "@/assets/portraits/moon.webp";
import slugger from "@/assets/portraits/slugger.webp";
import tee from "@/assets/portraits/tee.webp";
import tick from "@/assets/portraits/tick.webp";
import Image, { type StaticImageData } from "next/image";
import type { FoeKind } from "@/game/data/foes";
import { OUTFIT_IDS } from "@/game/data/outfits";
import { ITEM_IDS } from "@/game/save";
import type { ItemId, OutfitId } from "@/game/types";
import type { Mood } from "@/game/ui-state";
import { cx } from "./class-names";
import s from "./pictures.module.css";

/* Everything here was drawn by the game itself, and cut out. */

const PORTRAITS: Record<OutfitId | FoeKind, StaticImageData> = {
  bear,
  dojo,
  bee,
  dino,
  hero,
  moon,
  king,
  tee,
  slugger,
  builder,
  biker,
  captain,
  astro,
  champ,
  tick,
  boing,
  clunk,
};

export const isRobot = (looks: OutfitId | FoeKind): looks is FoeKind =>
  !OUTFIT_IDS.includes(looks as OutfitId);

/** Somebody from the waist up: a fighter in an outfit, or a robot. */
export const Portrait = ({ of, className }: { of: OutfitId | FoeKind; className?: string }) => (
  <Image
    src={PORTRAITS[of]}
    alt=""
    unoptimized
    draggable={false}
    loading="eager"
    className={cx(s.portrait, className)}
  />
);

const MOODS: readonly Mood[] = ["calm", "hurt", "laughing", "tired"];
const share = (index: number, count: number) => `${(index * 100) / (count - 1)}%`;

/** A fighter's face. assets/faces.webp has a row for each outfit and a column for each mood. */
export const Face = ({
  outfit,
  mood = "calm",
  className,
}: {
  outfit: OutfitId;
  mood?: Mood;
  className?: string;
}) => (
  <i
    className={cx(s.face, className)}
    style={{
      backgroundPosition: `${share(MOODS.indexOf(mood), MOODS.length)} ${share(OUTFIT_IDS.indexOf(outfit), OUTFIT_IDS.length)}`,
    }}
  />
);

const COLUMNS = 7;
const ROWS = 4;

/** Something from the shop. assets/items.webp holds them all, seven in a row. */
export const ItemPicture = ({ id, className }: { id: ItemId; className?: string }) => {
  const index = ITEM_IDS.indexOf(id);
  return (
    <i
      className={cx(s.item, className)}
      style={{
        backgroundPosition: `${share(index % COLUMNS, COLUMNS)} ${share(Math.floor(index / COLUMNS), ROWS)}`,
      }}
    />
  );
};
