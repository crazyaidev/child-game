import { FIGHTERS } from "@/game/data/fighters";
import type { Action } from "@/game/types";
import { useUi } from "../game-context";

const GUIDE: readonly { keys: readonly [Action, string][]; label: string }[] = [
  {
    keys: [
      ["left", "A"],
      ["right", "D"],
    ],
    label: "Walk",
  },
  { keys: [["up", "W"]], label: "Jump" },
  { keys: [["down", "S"]], label: "Duck" },
  { keys: [["punch", "J"]], label: "Punch" },
  { keys: [["kick", "K"]], label: "Kick" },
  { keys: [["block", "L"]], label: "Block" },
  { keys: [["super", "Space"]], label: "Super" },
];

/** The keys along the bottom. They light up while they are down. */
export function KeyGuide() {
  const pressed = useUi((state) => state.pressed);
  const hasGear = useUi((state) => state.bag.length > 1);
  const word = useUi(({ save }) => FIGHTERS[save.fighter].gearWord);
  return (
    <div id="keys">
      {GUIDE.map(({ keys, label }) => (
        <span key={label}>
          {keys.map(([action, name]) => (
            <kbd key={action} className={pressed[action] ? "on" : undefined}>
              {name}
            </kbd>
          ))}
          {label}
        </span>
      ))}
      {hasGear && (
        <span>
          <kbd className={pressed.swap ? "on" : undefined}>Q</kbd>
          Swap {word}
        </span>
      )}
    </div>
  );
}
