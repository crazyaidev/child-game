import { useRef, useState, type PointerEvent } from "react";
import type { Action } from "@/game/types";
import { useGame } from "../game-context";
import { Icon } from "../ui/Icon";
import s from "./TouchControls.module.css";

/** How far the thumb has to go before it counts, as a share of the way to the edge. */
const DEAD = 0.26;
/** The eight directions, clockwise from the right. */
const AROUND: readonly (readonly Action[])[] = [
  ["right"],
  ["down", "right"],
  ["down"],
  ["down", "left"],
  ["left"],
  ["up", "left"],
  ["up"],
  ["up", "right"],
];
const ARROWS = ["up", "left", "right", "down"] as const;

/** A stick under the left thumb. It leans eight ways, so commands can be drawn with it. */
export function Stick() {
  const game = useGame();
  const held = useRef<readonly Action[]>([]);
  const [lean, setLean] = useState<readonly [number, number]>([0, 0]);

  const hold = (actions: readonly Action[]) => {
    for (const action of held.current) if (!actions.includes(action)) game.release(action, "touch");
    for (const action of actions) if (!held.current.includes(action)) game.press(action, "touch");
    held.current = actions;
  };
  const steer = ({ currentTarget, clientX, clientY }: PointerEvent<HTMLElement>) => {
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    const x = (clientX - left - width / 2) / (width / 2);
    const y = (clientY - top - height / 2) / (height / 2);
    const far = Math.hypot(x, y);
    const share = Math.min(1, 0.62 / (far || 1));
    setLean([x * share, y * share]);
    if (far < DEAD) hold([]);
    else hold(AROUND[(Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8]);
  };
  const letGo = () => {
    hold([]);
    setLean([0, 0]);
  };
  return (
    <div
      className={s.stick}
      role="application"
      aria-label="Stick: walk, jump, duck, and hold it back to guard"
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        steer(event);
      }}
      onPointerMove={(event) =>
        event.currentTarget.hasPointerCapture(event.pointerId) && steer(event)
      }
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onContextMenu={(event) => event.preventDefault()}
    >
      {ARROWS.map((way) => (
        <i key={way} className={s[way]}>
          <Icon name={way} size="100%" />
        </i>
      ))}
      <b style={{ translate: `${lean[0] * 50}% ${lean[1] * 50}%` }} />
    </div>
  );
}
