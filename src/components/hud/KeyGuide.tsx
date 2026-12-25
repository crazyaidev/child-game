import { FIGHTERS } from "@/game/data/fighters";
import type { Action } from "@/game/types";
import { useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { Key } from "../ui/Key";
import s from "./KeyGuide.module.css";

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

/** Friends don't punch and kick each other. */
const IN_A_TOY_FIGHT: Partial<Record<string, string>> = { Punch: "Swing", Kick: "Big swing" };

/** The keys along the bottom. They light up while they are down. In a real fight they go after a while. */
export function KeyGuide() {
  const pressed = useUi((state) => state.pressed);
  const hasGear = useUi((state) => state.bag.length > 1);
  const word = useUi(({ save }) => FIGHTERS[save.fighter].gearWord);
  const label = useUi((state) => state.roundLabel);
  const versus = useUi((state) => state.mode === "versus");
  return (
    <div key={label} className={cx(s.keys, label !== "Practice" && s.brief)}>
      {GUIDE.map(({ keys, label }) => (
        <span key={label}>
          {keys.map(([action, name]) => (
            <Key key={action} down={pressed[action]}>
              {name}
            </Key>
          ))}
          {(versus && IN_A_TOY_FIGHT[label]) || label}
        </span>
      ))}
      {hasGear && (
        <span>
          <Key down={pressed.swap}>Q</Key>
          Swap {word}
        </span>
      )}
    </div>
  );
}
