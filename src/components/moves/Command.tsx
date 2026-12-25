import type { Motion } from "@/game/data/moves";
import { Icon } from "../ui/Icon";
import s from "./Command.module.css";

/** How far each arrow is turned, by its number on a number pad. 6 points ahead. */
const TURNS: Record<string, number> = {
  6: 0,
  3: 45,
  2: 90,
  1: 135,
  4: 180,
  7: 225,
  8: 270,
  9: 315,
};
const WORDS: Record<Motion, string> = {
  "236": "down, down and ahead, ahead",
  "214": "down, down and back, back",
  "623": "ahead, down, down and ahead",
};

/** The way the stick goes before a punch or a kick, for a fighter who faces right. */
export const Command = ({
  motion,
  limb,
  twice,
}: {
  motion: Motion;
  limb: "punch" | "kick";
  twice?: boolean;
}) => (
  <span
    className={s.command}
    role="img"
    aria-label={`${twice ? "twice " : ""}${WORDS[motion]}, ${limb}`}
  >
    {[...(twice ? motion + motion : motion)].map((pad, i) => (
      <i key={i} style={{ rotate: `${TURNS[pad]}deg` }}>
        <Icon name="ahead" size="100%" />
      </i>
    ))}
    <i className={s.limb}>
      <Icon name={limb === "punch" ? "fist" : "boot"} size="100%" />
    </i>
  </span>
);
