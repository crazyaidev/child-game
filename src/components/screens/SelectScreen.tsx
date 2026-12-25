import type { CSSProperties } from "react";
import { FIGHTER_IDS, FIGHTERS } from "@/game/data/fighters";
import type { Goal } from "@/game/ui-state";
import cloth from "../cloth/cloth.module.css";
import { Roster } from "../cloth/Roster";
import { useClick, useGame, useUi } from "../game-context";
import { FighterFacts } from "../moves/FighterFacts";
import { IconButton } from "../ui/Button";
import { cx } from "../ui/class-names";
import { DifficultyPicker } from "./DifficultyPicker";
import { OutfitPicker } from "./OutfitPicker";
import { Screen } from "./Screen";
import s from "./SelectScreen.module.css";

const GO_ON: Record<Goal, (name: string) => string> = {
  masters: (name) => `Choose ${name}`,
  men: () => "Fight the wooden men",
  training: () => "Start training",
};

/** Who you are going to be: ten banners at the top, what the picked one can do, and he himself to show it. */
export function SelectScreen({ goal }: { goal: Goal }) {
  const game = useGame();
  const { kit, fighter } = useUi((state) => state.save);
  const fetching = useUi((state) => state.fetching);
  const picked = fetching?.fighter ?? fighter;
  const { name } = FIGHTERS[picked];
  return (
    <>
      <Roster
        label="Fighter"
        ids={FIGHTER_IDS}
        picked={picked}
        wears={(id) => kit[id].wears}
        onPick={(id) => void game.pickFighter(id)}
      />
      <Screen
        title="Choose your fighter"
        head={<Heading />}
        page={picked}
        actions={[
          fetching
            ? { label: fetchText(fetching), onSelect: () => {}, disabled: true }
            : {
                label: GO_ON[goal](name.replace(/^The /, "the ")),
                onSelect: () => game.goOn(goal),
              },
        ]}
      >
        <FighterFacts id={picked} watch={!fetching} />
        {goal === "men" && <DifficultyPicker />}
        {!fetching && <OutfitPicker />}
      </Screen>
    </>
  );
}

export function fetchText(state: { percent: number } | { failed: true }) {
  if ("failed" in state) return "Didn’t load. Pick again to retry";
  return `Loading, ${state.percent}%`;
}

/** His name on his own cloth. */
function Heading() {
  const game = useGame();
  const click = useClick();
  const { fighter } = useUi((state) => state.save);
  const fetching = useUi((state) => state.fetching);
  const { name, chinese, style, styleChinese, dye } = FIGHTERS[fetching?.fighter ?? fighter];
  return (
    <header className={cx(cloth.cloth, s.heading)} style={{ "--dye": dye } as CSSProperties}>
      <IconButton icon="back" label="Back" onClick={click(game.showTitle)} />
      <div>
        <h2>{name}</h2>
        <p>
          {style} <span lang="zh-Hant">{styleChinese}</span>
        </p>
      </div>
      <span className={s.brush} lang="zh-Hant" aria-hidden>
        {chinese}
      </span>
    </header>
  );
}
