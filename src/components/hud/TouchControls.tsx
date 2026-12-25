import type { PointerEvent } from "react";
import type { Action } from "@/game/types";
import { useGame, useUi } from "../game-context";
import { GearSlots } from "./GearSlots";

interface Pad {
  action: Action;
  label: string;
  name?: string;
  column?: number;
}

const MOVE: readonly Pad[] = [
  { action: "up", label: "Up", name: "Jump", column: 2 },
  { action: "left", label: "Left", name: "Walk left", column: 1 },
  { action: "down", label: "Down", name: "Duck" },
  { action: "right", label: "Right", name: "Walk right" },
];
const FIGHT: readonly Pad[] = [
  { action: "super", label: "Super" },
  { action: "block", label: "Block" },
  { action: "punch", label: "Punch" },
  { action: "kick", label: "Kick" },
];

/** Buttons for thumbs, in the two bottom corners. */
export function TouchControls() {
  return (
    <div id="touch">
      {[MOVE, FIGHT].map((pads, i) => (
        <div key={i} className="pad">
          {pads.map((pad) => (
            <TouchButton key={pad.action} {...pad} />
          ))}
        </div>
      ))}
      <GearSlots />
    </div>
  );
}

function TouchButton({ action, label, name, column }: Pad) {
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
      className={pressed ? "on" : undefined}
      style={column ? { gridColumn: column } : undefined}
      aria-label={name}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      {label}
    </button>
  );
}
