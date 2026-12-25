import type { CSSProperties } from "react";
import { FIGHTERS } from "@/game/data/fighters";
import type { Seat } from "@/game/online/messages";
import type { FighterId } from "@/game/types";
import type { OnlineState } from "@/game/ui-state";
import cloth from "../cloth/cloth.module.css";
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
  const { friend, fetching } = useUi((state) => state.online);
  const yours = useUi((state) => state.save.fighter);
  const ready = !!friend?.ready && hasBoth(friend, yours);
  const fighter = friend && FIGHTERS[friend.fighter];
  return (
    <div
      className={cx(cloth.cloth, s.bar)}
      style={{ "--dye": fighter?.dye ?? "#8b9691" } as CSSProperties}
      role="status"
    >
      <div className={s.face}>{friend && <Face of={friend.outfit} />}</div>
      <p>
        <b>{Friend(friend)}</b>
        {fighter?.name}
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
