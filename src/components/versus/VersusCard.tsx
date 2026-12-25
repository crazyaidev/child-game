import type { CSSProperties } from "react";
import { FIGHTERS } from "@/game/data/fighters";
import { FOES, type FoeKind } from "@/game/data/foes";
import { OUTFITS } from "@/game/data/outfits";
import type { Contender } from "@/game/ui-state";
import { Brush } from "../cloth/Brush";
import cloth from "../cloth/cloth.module.css";
import { useGame, useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { Portrait, type Looks } from "../ui/pictures";
import s from "./VersusCard.module.css";

/** Two curtains, each in the colour of a fighter, close over the screen and open on the fight. */
export function VersusCard() {
  const game = useGame();
  const card = useUi((state) => state.card);
  if (!card) return null;
  const { left, partner, right, text, opening } = card;
  const yours = partner ? [left, partner] : [left];
  const names = yours.map(({ name }) => name).join(" and ");
  return (
    <div
      className={cx(s.card, opening && s.opening)}
      role="dialog"
      aria-label={`${names} against ${right.name}. ${text}`}
      onPointerDown={game.skipCard}
    >
      <Curtain side="right" fighters={[right]} />
      <Curtain side="left" fighters={yours} />
      <p className={s.text}>
        <i className={cloth.stroke} aria-hidden />
        <span>{text}</span>
      </p>
    </div>
  );
}

const isWooden = (looks: Looks): looks is FoeKind => !(looks in OUTFITS);

/** What is written on somebody's curtain, and its colour. */
function clothOf(looks: Looks) {
  if (isWooden(looks)) {
    const { body, number } = FOES.find(({ kind }) => kind === looks)!;
    return { dye: body, brush: `木人${number}` };
  }
  const { dye, chinese } = FIGHTERS[OUTFITS[looks].owner];
  return { dye, brush: chinese };
}

function Curtain({ side, fighters }: { side: "left" | "right"; fighters: readonly Contender[] }) {
  const { dye, brush } = clothOf(fighters[0].looks);
  return (
    <div
      className={cx(s.half, s[side], fighters.length > 1 && s.two)}
      style={{ "--dye": dye } as CSSProperties}
    >
      <div className={cx(cloth.cloth, s.cloth)}>
        <Brush text={brush} className={s.brush} />
        {fighters.map(({ looks }, i) => (
          <Portrait key={i} of={looks} className={s.portrait} />
        ))}
        <p className={s.names}>
          {fighters.map(({ name }, i) => (
            <b key={i}>{name}</b>
          ))}
        </p>
      </div>
    </div>
  );
}
