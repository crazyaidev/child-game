import { FIGHTERS } from "@/game/data/fighters";
import type { Seat } from "@/game/online/messages";
import type { FighterId } from "@/game/types";
import type { OnlineState } from "@/game/ui-state";
import { useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { Icon } from "../ui/Icon";
import { Face } from "../ui/pictures";
import s from "./FriendBar.module.css";
import { Friend } from "./words";

/**
 * Who your friend is, and how far he has got.
 *
 * @param meanwhile what he does until he is ready
 */
export function FriendBar({ meanwhile }: { meanwhile: string }) {
  const { friend, fetching, settings } = useUi((state) => state.online);
  const yours = useUi((state) => state.save.fighter);
  const ready = !!friend?.ready && hasBoth(friend, yours);
  return (
    <div className={cx(s.bar, settings.mode === "team" && s.partner)} role="status">
      <div className={s.tile}>{friend && <Face outfit={friend.outfit} />}</div>
      <p>
        <b>{Friend(friend)}</b>
        {friend && FIGHTERS[friend.fighter].name}
      </p>
      <span className={cx(s.state, ready && s.ready)}>
        {ready && <Icon name="check" size={18} />}
        {ready ? "Ready" : (doing(friend, fetching) ?? meanwhile)}
      </span>
    </div>
  );
}

/** The match can't start before both fighters have arrived on both sides. */
const hasBoth = (friend: Seat, yours: FighterId) =>
  friend.loaded.includes(yours) && friend.loaded.includes(friend.fighter);

function doing(friend: OnlineState["friend"], fetching: number | null) {
  if (!friend) return "Coming in";
  if (fetching !== null) return `Loading, ${fetching}%`;
  if (friend.away) return "Away";
  return friend.ready ? "Loading" : null;
}
