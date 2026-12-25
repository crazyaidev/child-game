import { LEVELS } from "@/game/data/levels";
import type { LevelIndex } from "@/game/types";
import { useClick, useGame, useUi } from "../game-context";
import { moveWithArrows } from "./arrow-keys";

export function DifficultyPicker() {
  const game = useGame();
  const click = useClick();
  const level = useUi((state) => state.save.level);
  return (
    <div className="pick">
      <h3 id="difficulty">Difficulty</h3>
      <div
        className="seg"
        role="radiogroup"
        aria-labelledby="difficulty"
        onKeyDown={(event) => moveWithArrows(event, 1, (button) => button.click())}
      >
        {LEVELS.map(({ name }, i) => (
          <button
            key={name}
            role="radio"
            aria-checked={i === level}
            tabIndex={i === level ? 0 : -1}
            onClick={click(() => game.setLevel(i as LevelIndex))}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="note">{LEVELS[level].note}</p>
    </div>
  );
}
