import { FIGHTERS } from "@/game/data/fighters";
import type { FighterId } from "@/game/types";
import { useClick, useGame, useUi } from "../game-context";
import { Command } from "./Command";
import { LABELS } from "./labels";
import s from "./Techniques.module.css";

const WISHES = ["special1", "special2", "special3"] as const;

/** His three techniques and his super move, with what you press for them. */
export function Techniques({
  id,
  watch,
  heading = watch ? "Techniques, press one to see it" : "Techniques",
}: {
  id: FighterId;
  watch?: boolean;
  heading?: string;
}) {
  const game = useGame();
  const click = useClick();
  const { skills } = FIGHTERS[id];
  const device = useUi((state) => state.device);
  const rows = [
    ...skills.specials.map(({ move, motion, with: limb }, i) => ({
      wish: WISHES[i],
      name: skills.moves[move].name,
      how: <Command motion={motion} limb={limb} />,
    })),
    {
      wish: "super" as const,
      name: skills.moves[skills.super].name,
      how: <span className={s.super}>Super, {LABELS[device].super}</span>,
    },
  ];
  return (
    <section>
      <h3>{heading}</h3>
      <ul className={s.rows}>
        {rows.map(({ wish, name, how }) => (
          <li key={wish}>
            <button type="button" disabled={!watch} onClick={click(() => game.showcase.show(wish))}>
              <span>{name}</span>
              {how}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
