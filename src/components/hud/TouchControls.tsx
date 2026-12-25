import type { PointerEvent } from "react";
import type { Action } from "@/game/types";
import { useGame, useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { Icon } from "../ui/Icon";
import type { IconName } from "../ui/icons";
import { GearSlots } from "./GearSlots";
import s from "./TouchControls.module.css";

interface Pad {
  action: Action;
  icon: IconName;
  /** Shown on the button, unless its picture says enough. */
  label?: string;
  name: string;
}

const MOVE: readonly Pad[] = [
  { action: "up", icon: "up", name: "Jump" },
  { action: "left", icon: "left", name: "Walk left" },
  { action: "down", icon: "down", name: "Duck" },
  { action: "right", icon: "right", name: "Walk right" },
];
const FIGHT: readonly Pad[] = [
  { action: "super", icon: "super", label: "Super", name: "Super" },
  { action: "block", icon: "shield", label: "Block", name: "Block" },
  { action: "punch", icon: "fist", label: "Punch", name: "Punch" },
  { action: "kick", icon: "boot", label: "Kick", name: "Kick" },
];

/** Friends only have soft toys for each other. */
const TOY_FIGHT: readonly Pad[] = [
  ...FIGHT.slice(0, 2),
  { action: "punch", icon: "swap", label: "Swing", name: "Swing" },
  { action: "kick", icon: "star", label: "Big swing", name: "Big swing" },
];

/** Buttons for thumbs, in the two bottom corners. */
export function TouchControls() {
  const ready = useUi((state) => state.you.honey === 100);
  const versus = useUi((state) => state.mode === "versus");
  return (
    <div className={s.touch}>
      <div className={s.move}>
        {MOVE.map((pad) => (
          <TouchButton key={pad.action} {...pad} />
        ))}
      </div>
      <div className={s.fight}>
        {(versus ? TOY_FIGHT : FIGHT).map((pad) => (
          <TouchButton key={pad.action} {...pad} lit={pad.action === "super" && ready} />
        ))}
      </div>
      <GearSlots />
    </div>
  );
}

function TouchButton({ action, icon, label, name, lit }: Pad & { lit?: boolean }) {
  const game = useGame();
  const pressed = useUi((state) => !!state.pressed[action]);
  const release = () => game.release(action, "touch");
  const press = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    // so letting go still counts when the thumb has slid off
    event.currentTarget.setPointerCapture(event.pointerId);
    game.press(action, "touch");
  };
  return (
    <button
      type="button"
      className={cx(s.button, s[action], lit && s.lit, pressed && s.on)}
      aria-label={name}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Icon name={icon} size={label ? 26 : 30} />
      {label}
    </button>
  );
}
