import { FIGHTERS } from "@/game/data/fighters";
import { GEAR_MOVES, TRICKS } from "@/game/data/gear-moves";
import type { Specials } from "@/game/data/moves";
import type { Button, FighterId, PracticeGearId } from "@/game/types";
import { useUi } from "../game-context";
import { Key } from "../ui/Key";
import { Command } from "./Command";
import { LABELS, STICK } from "./labels";
import s from "./MoveList.module.css";

const BUTTONS: readonly Button[] = ["lightPunch", "heavyPunch", "lightKick", "heavyKick"];

/**
 * Everything a fighter can do, and how: the special button does it at once, or the stick draws it as in the great
 * fighting games.
 *
 * @param gear padded gear he fights with instead
 */
export function MoveList({ id, gear }: { id: FighterId; gear?: PracticeGearId }) {
  const device = useUi((state) => state.device);
  const { skills } = FIGHTERS[id];
  const label = LABELS[device];
  const stick = STICK[device];
  const specials: Specials = gear ? TRICKS[gear] : skills.specials;
  const nameOf = (move: string) => (GEAR_MOVES[move] ?? skills.moves[move]).name;
  const held = [null, stick.ahead, stick.down];
  return (
    <>
      <section>
        <h3>Techniques</h3>
        <ul className={s.techniques}>
          {specials.map(({ move, motion, with: limb }, i) => (
            <li key={move}>
              <b>{nameOf(move)}</b>
              <span>
                {held[i] && <Key>{held[i]}</Key>}
                <Key>{label.special}</Key>
                or
                <Command motion={motion} limb={limb} />
              </span>
            </li>
          ))}
          <li>
            <b>{nameOf(skills.super)}</b>
            <span>
              <Key>{label.super}</Key>
              or
              <Command motion="236" limb="punch" twice />
            </span>
            <small>The super move, once the bar at the bottom has turned gold</small>
          </li>
        </ul>
      </section>
      {!gear && (
        <section>
          <h3>Attacks</h3>
          <ul className={s.attacks}>
            {BUTTONS.map((button) => (
              <li key={button}>
                <Key>{label[button]}</Key>
                {nameOf(skills.stand[button])}
              </li>
            ))}
            <li>
              <Key>{label.throw}</Key>
              {nameOf(skills.grab)}
            </li>
          </ul>
        </section>
      )}
    </>
  );
}
