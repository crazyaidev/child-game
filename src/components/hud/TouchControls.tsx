import type { PointerEvent } from "react";
import type { Action } from "@/game/types";
import { useGame, useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { Icon } from "../ui/Icon";
import type { IconName } from "../ui/icons";
import { GearSlots } from "./GearSlots";
import { Stick } from "./Stick";
import s from "./TouchControls.module.css";

interface Pad {
  action: Action;
  icon: IconName;
  label: string;
  /** Heavy ones have a bigger picture. */
  heavy?: boolean;
}

const FIGHT: readonly Pad[] = [
  { action: "lightPunch", icon: "fist", label: "Light" },
  { action: "heavyPunch", icon: "fist", label: "Heavy", heavy: true },
  { action: "special", icon: "star", label: "Special" },
  { action: "lightKick", icon: "boot", label: "Light" },
  { action: "heavyKick", icon: "boot", label: "Heavy", heavy: true },
  { action: "throw", icon: "grab", label: "Throw" },
];
/** In a practice bout everybody swings padded gear, and nobody is thrown. */
const PADDED: readonly Pad[] = [
  { action: "lightPunch", icon: "swap", label: "Swing" },
  { action: "heavyPunch", icon: "swap", label: "Hard", heavy: true },
  { action: "special", icon: "star", label: "Special" },
  { action: "lightKick", icon: "down", label: "Low" },
];
const NAMES: Partial<Record<Action, string>> = {
  lightPunch: "Light punch",
  heavyPunch: "Heavy punch",
  lightKick: "Light kick",
  heavyKick: "Heavy kick",
};

/** A stick for the left thumb and buttons for the right one. */
export function TouchControls() {
  const ready = useUi((state) => state.you.power === 100);
  const padded = useUi((state) => state.padded);
  return (
    <div className={s.touch}>
      <Stick />
      <div className={s.fight}>
        {ready && <TouchButton action="super" icon="super" label="Super" lit />}
        {(padded ? PADDED : FIGHT).map((pad) => (
          <TouchButton key={pad.action} {...pad} />
        ))}
      </div>
      <GearSlots />
    </div>
  );
}

function TouchButton({ action, icon, label, heavy, lit }: Pad & { lit?: boolean }) {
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
      aria-label={NAMES[action] ?? label}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Icon name={icon} size={heavy ? 30 : 22} />
      <span>{label}</span>
    </button>
  );
}
