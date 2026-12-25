import type { Contender } from "@/game/ui-state";
import { useGame, useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { isRobot, Portrait } from "../ui/pictures";
import s from "./VersusCard.module.css";

/** Two halves of the mat slide in from both sides, lock together over the screen, and open on the next fight. */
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
      <Half side="right" fighters={[right]} />
      <Half side="left" fighters={yours} />
      <p className={s.text}>{text}</p>
    </div>
  );
}

const Half = ({ side, fighters }: { side: "left" | "right"; fighters: readonly Contender[] }) => (
  <div className={cx(s.half, s[side], fighters.length > 1 && s.two)}>
    {fighters.map(({ looks }, i) => (
      // robots are drawn looking to the left already
      <Portrait
        key={i}
        of={looks}
        className={cx(s.portrait, side === "right" && !isRobot(looks) && s.turned)}
      />
    ))}
    <p className={s.names}>
      {fighters.map(({ name }, i) => (
        <b key={i}>{name}</b>
      ))}
    </p>
  </div>
);
