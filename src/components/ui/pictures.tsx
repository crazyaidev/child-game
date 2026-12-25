import Image, { type StaticImageData } from "next/image";
import astro from "@/assets/portraits/astro.webp";
import bear from "@/assets/portraits/bear.webp";
import bee from "@/assets/portraits/bee.webp";
import biker from "@/assets/portraits/biker.webp";
import bronze from "@/assets/portraits/bronze.webp";
import builder from "@/assets/portraits/builder.webp";
import captain from "@/assets/portraits/captain.webp";
import champ from "@/assets/portraits/champ.webp";
import dino from "@/assets/portraits/dino.webp";
import dojo from "@/assets/portraits/dojo.webp";
import fang from "@/assets/portraits/fang.webp";
import fang2 from "@/assets/portraits/fang2.webp";
import fong from "@/assets/portraits/fong.webp";
import fong2 from "@/assets/portraits/fong2.webp";
import hero from "@/assets/portraits/hero.webp";
import hung from "@/assets/portraits/hung.webp";
import hung2 from "@/assets/portraits/hung2.webp";
import king from "@/assets/portraits/king.webp";
import longarm from "@/assets/portraits/longarm.webp";
import moon from "@/assets/portraits/moon.webp";
import sentry from "@/assets/portraits/sentry.webp";
import slugger from "@/assets/portraits/slugger.webp";
import tee from "@/assets/portraits/tee.webp";
import wanglang from "@/assets/portraits/wanglang.webp";
import wanglang2 from "@/assets/portraits/wanglang2.webp";
import wusong from "@/assets/portraits/wusong.webp";
import wusong2 from "@/assets/portraits/wusong2.webp";
import yanqing from "@/assets/portraits/yanqing.webp";
import yanqing2 from "@/assets/portraits/yanqing2.webp";
import yim from "@/assets/portraits/yim.webp";
import yim2 from "@/assets/portraits/yim2.webp";
import zhang from "@/assets/portraits/zhang.webp";
import zhang2 from "@/assets/portraits/zhang2.webp";
import type { FoeKind } from "@/game/data/foes";
import { GEAR } from "@/game/data/gear";
import type { GearId, OutfitId } from "@/game/types";
import { cx } from "./class-names";
import s from "./pictures.module.css";

/* Everything here was drawn by the game itself, and cut out. */

export type Looks = OutfitId | FoeKind;

/** From the waist up. The faces in assets/faces.webp are in the same order, eight in a row. */
const PORTRAITS: Record<Looks, StaticImageData> = {
  zhang,
  zhang2,
  yim,
  yim2,
  wusong,
  wusong2,
  yanqing,
  yanqing2,
  hung,
  hung2,
  fong,
  fong2,
  fang,
  fang2,
  wanglang,
  wanglang2,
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
  sentry,
  longarm,
  bronze,
};
const LOOKS = Object.keys(PORTRAITS);

/** Somebody from the waist up, looking to the right: a fighter in an outfit, or a wooden man. */
export const Portrait = ({ of, className }: { of: Looks; className?: string }) => (
  <Image
    src={PORTRAITS[of]}
    alt=""
    unoptimized
    draggable={false}
    loading="eager"
    className={cx(s.portrait, className)}
  />
);

/** Where a picture is on a sheet with so many columns and rows. */
const place = (index: number, columns: number, rows: number) => ({
  backgroundPosition: `${((index % columns) * 100) / (columns - 1)}% ${(Math.floor(index / columns) * 100) / (rows - 1)}%`,
});

/** Only the face. */
export const Face = ({ of, className }: { of: Looks; className?: string }) => (
  <i className={cx(s.face, className)} style={place(LOOKS.indexOf(of), 8, 5)} />
);

const GEAR_IDS = Object.keys(GEAR);

/** A piece of gear. assets/gear.webp holds them all, six in a row. */
export const GearPicture = ({ id, className }: { id: GearId; className?: string }) => (
  <i className={cx(s.gear, className)} style={place(GEAR_IDS.indexOf(id), 6, 2)} />
);
