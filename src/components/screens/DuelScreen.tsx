import { FIGHTERS } from "@/game/data/fighters";
import { LEVELS } from "@/game/data/levels";
import type { Menu } from "@/game/ui-state";
import { Seal } from "../cloth/Seal";
import { useGame, useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { Bill } from "./Bill";
import { DifficultyPicker } from "./DifficultyPicker";
import s from "./DuelScreen.module.css";
import { hisOrHer } from "./LadderScreen";
import { useShopAction } from "./ResultScreens";
import { Screen, type ScreenAction } from "./Screen";

/** The end of a match against a master, with his seal if you have beaten him. */
export function DuelScreen(menu: Extract<Menu, { kind: "duel" }>) {
  const { won, master, wins, newSeal, next, receipt } = menu;
  const game = useGame();
  const level = useUi((state) => state.save.level);
  const { name, tip } = FIGHTERS[master];
  const shop = useShopAction();
  const all: ScreenAction = {
    label: "The eight masters",
    onSelect: () => game.openLadder(next ?? master),
  };
  const again: ScreenAction = { label: "Try again", onSelect: game.tryAgain };
  const onwards: ScreenAction = next
    ? { label: `Challenge ${FIGHTERS[next].name}`, onSelect: () => void game.challenge(next) }
    : all;
  const complete = won && newSeal && !next;
  return (
    <Screen
      title={complete ? "All eight seals are yours" : won ? `${name} is beaten` : `${name} wins`}
      text={won ? undefined : tip}
      actions={won ? (next ? [onwards, all, shop] : [all, shop]) : [again, all, shop]}
    >
      {won && (
        <div className={s.prize}>
          <Seal of={master} className={cx(s.seal, newSeal && s.stamped)} />
          <p>
            <b>{score(wins)}</b>
            {newSeal
              ? `This is ${hisOrHer(master)} seal. You earned it on ${LEVELS[level].name}.`
              : `You had ${hisOrHer(master)} seal already. A harder level stamps it again.`}
          </p>
        </div>
      )}
      <Bill receipt={receipt} />
      {!won && <DifficultyPicker />}
    </Screen>
  );
}

const score = ([yours, theirs]: readonly [number, number]) =>
  theirs ? `Two rounds to one` : yours === 2 ? "Two rounds to none" : "Beaten";
