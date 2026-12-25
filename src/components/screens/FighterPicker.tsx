import { FIGHTER_IDS, FIGHTERS } from "@/game/data/fighters";
import type { FighterId } from "@/game/types";
import type { UiState } from "@/game/ui-state";
import { useClick, useGame, useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { Portrait } from "../ui/pictures";
import s from "./FighterPicker.module.css";
import { moveWithArrows } from "./keys";

/** Who fights: both of them, in whatever they are wearing. A low one leaves more room for the rest. */
export function FighterPicker({ low }: { low?: boolean }) {
  const game = useGame();
  const click = useClick();
  const { fighter, kit } = useUi((state) => state.save);
  const fetching = useUi((state) => state.fetching);
  const pick = (id: FighterId) => void game.pickFighter(id);
  return (
    <div>
      <div
        className={cx(s.pair, low && s.low)}
        role="radiogroup"
        aria-label="Fighter"
        onKeyDown={(event) => moveWithArrows(event, 1, (button) => button.click())}
      >
        {FIGHTER_IDS.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={id === fighter}
            tabIndex={id === fighter ? 0 : -1}
            className={cx(s.fighter, id === fighter && s.on)}
            onClick={click(() => pick(id))}
          >
            <Portrait of={kit[id].wears} className={s.portrait} />
            <span>{FIGHTERS[id].name}</span>
          </button>
        ))}
      </div>
      {fetching && (
        <p className={s.note} role="status">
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
