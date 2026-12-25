import { FIGHTER_IDS, FIGHTERS } from "@/game/data/fighters";
import type { UiState } from "@/game/ui-state";
import { useClick, useGame, useUi } from "../game-context";
import { portrait } from "../ui/pictures";
import { moveWithArrows } from "./arrow-keys";

/** Who fights: two portraits, in whatever each of them is wearing. */
export function FighterPicker() {
  const game = useGame();
  const click = useClick();
  const { fighter, kit } = useUi((state) => state.save);
  const fetching = useUi((state) => state.fetching);
  return (
    <div className="pick">
      <h3 id="fighter">Fighter</h3>
      <div
        className="duo"
        role="radiogroup"
        aria-labelledby="fighter"
        onKeyDown={(event) => moveWithArrows(event, 1, (button) => button.click())}
      >
        {FIGHTER_IDS.map((id) => (
          <button
            key={id}
            role="radio"
            aria-checked={id === fighter}
            tabIndex={id === fighter ? 0 : -1}
            onClick={click(() => void game.pickFighter(id))}
          >
            <span className="pic" style={portrait(kit[id].wears)} />
            {FIGHTERS[id].name}
          </button>
        ))}
      </div>
      {fetching && (
        <p className="note" role="status">
          {messageFor(fetching)}
        </p>
      )}
    </div>
  );
}

function messageFor(fetching: NonNullable<UiState["fetching"]>) {
  if ("failed" in fetching) return "He didn’t load. Check your connection and try again.";
  return `Getting the ${FIGHTERS[fetching.fighter].name.toLowerCase()} ready, ${fetching.percent}%`;
}
