import { useClick, useGame, useUi } from "../game-context";
import { Friend, friendIn } from "../friend/words";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import s from "./HeldNotice.module.css";

/** Why an online match stands still. */
export function HeldNotice() {
  const game = useGame();
  const click = useClick();
  const { held, friend } = useUi((state) => state.online);
  if (!held) return null;
  return (
    <div className={s.notice} role="status">
      <Icon name={held === "away" ? "pause" : "noSignal"} size={28} />
      <p>
        {held === "away"
          ? `${Friend(friend)} has paused the match.`
          : `Nothing arrives from ${friendIn(friend)}. Waiting for the connection.`}
      </p>
      <Button onClick={click(game.showTitle)}>Leave</Button>
    </div>
  );
}
