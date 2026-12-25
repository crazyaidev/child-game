import type { Contender } from "@/game/ui-state";
import { useGame, useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { Portrait } from "../ui/pictures";
import s from "./VersusCard.module.css";

/** Two halves of the mat slide in from both sides, lock together over the screen, and open on the next fight. */
export function VersusCard() {
  const game = useGame();
  const card = useUi((state) => state.card);
  if (!card) return null;
  return (
    <div
      className={cx(s.card, card.opening && s.opening)}
      role="dialog"
      aria-label={`${card.left.name} against ${card.right.name}. ${card.text}`}
      onPointerDown={game.skipCard}
    >
      <Half {...card.right} side="right" />
      <Half {...card.left} side="left" />
      <p className={s.text}>{card.text}</p>
    </div>
  );
}

const Half = ({ name, looks, side }: Contender & { side: "left" | "right" }) => (
  <div className={cx(s.half, s[side])}>
    <Portrait of={looks} className={s.portrait} />
    <b>{name}</b>
  </div>
);
