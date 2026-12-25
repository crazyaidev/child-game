import type { Action } from "@/game/types";
import { useUi } from "../game-context";
import { LABELS } from "../moves/labels";
import { cx } from "../ui/class-names";
import { Key } from "../ui/Key";
import s from "./KeyGuide.module.css";

type Shown = Exclude<Action, "left" | "right" | "up" | "down">;

/** `padded` is what they do in a practice bout, where `null` means nothing. */
const GUIDE: readonly { actions: readonly Shown[]; label: string; padded?: string | null }[] = [
  { actions: ["lightPunch", "heavyPunch"], label: "Punch", padded: "Swing" },
  { actions: ["lightKick", "heavyKick"], label: "Kick", padded: "Low, or hard" },
  { actions: ["special"], label: "Technique" },
  { actions: ["throw"], label: "Throw", padded: null },
  { actions: ["super"], label: "Super" },
];
const WALK: readonly [Action, string][] = [
  ["up", "W"],
  ["left", "A"],
  ["down", "S"],
  ["right", "D"],
];

/** The keys along the bottom. They light up while they are down. In a real fight they go after a while. */
export function KeyGuide() {
  const pressed = useUi((state) => state.pressed);
  const hasGear = useUi((state) => state.bag.length > 1);
  const round = useUi((state) => state.roundLabel);
  const padded = useUi((state) => state.padded);
  const device = useUi((state) => state.device);
  const label = LABELS[device];
  return (
    <div key={round} className={cx(s.keys, round !== "Training" && s.brief)}>
      {device === "keys" && (
        <span>
          {WALK.map(([action, name]) => (
            <Key key={action} down={pressed[action]}>
              {name}
            </Key>
          ))}
          Move, back is guard
        </span>
      )}
      {GUIDE.map(({ actions, label: what, padded: instead }) =>
        padded && instead === null ? null : (
          <span key={what}>
            {actions.map((action) => (
              <Key key={action} down={pressed[action]}>
                {label[action]}
              </Key>
            ))}
            {(padded && instead) || what}
          </span>
        ),
      )}
      {hasGear && (
        <span>
          <Key down={pressed.swap}>{label.swap}</Key>
          Gear
        </span>
      )}
    </div>
  );
}
