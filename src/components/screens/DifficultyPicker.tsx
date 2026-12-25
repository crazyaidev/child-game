import { LEVELS } from "@/game/data/levels";
import type { LevelIndex } from "@/game/types";
import { useClick, useGame, useUi } from "../game-context";
import { Segments } from "../ui/Segments";

export function DifficultyPicker() {
  const game = useGame();
  const click = useClick();
  const level = useUi((state) => state.save.level);
  return (
    <Segments
      heading="Difficulty"
      options={LEVELS.map(({ name }) => name)}
      picked={level}
      onPick={(i) => click(() => game.setLevel(i as LevelIndex))()}
      note={LEVELS[level].note}
    />
  );
}
