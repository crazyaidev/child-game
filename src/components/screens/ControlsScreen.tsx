import { FIGHTERS, type Fighter } from "@/game/data/fighters";
import { useUi } from "../game-context";
import { Key } from "../ui/Key";
import { useCoarsePointer } from "../use-coarse-pointer";
import s from "./ControlsScreen.module.css";
import { Screen } from "./Screen";

/** Keys pressed one after the other, or held together when there is a plus between them. */
type Row = readonly [keys: readonly string[], what: string];
interface Group {
  name: string;
  rows: readonly Row[];
}

const groupsFor = (
  { gearWord, superName }: Fighter,
  thumbs: boolean,
  versus: boolean,
): readonly Group[] => {
  const upper = gearWord === "tool" ? "Tool" : "Toy";
  const swap: Row = [
    [thumbs ? upper : "Q"],
    thumbs ? "Tap one to hold it" : "Swap, or press its number",
  ];
  const move: Group = {
    name: "Move",
    rows: [
      [["A", "D"], "Walk"],
      [["W"], "Jump"],
      [["S"], "Duck, under high swings"],
      [["L"], "Hold to block"],
    ],
  };
  if (versus) {
    return [
      move,
      {
        name: "With a toy",
        rows: [
          swap,
          [["J"], "Swing, throw or blow it"],
          [["K"], "Big swing"],
          [["S", "+", "J"], "Trip your friend up"],
          [["W", "J"], "Swing from the air"],
          [["Space"], `${superName}, with a full honey bar`],
        ],
      },
    ];
  }
  return [
    move,
    {
      name: `With a ${gearWord}`,
      rows: [swap, [["J"], "Swing or throw it"], [["S", "+", "J"], "Trip them up"]],
    },
    {
      name: "Attack",
      rows: [
        [["J", "J", "J"], "Jab, cross, uppercut"],
        [["K", "K"], "Front kick, spin kick"],
        [["S", "+", "K"], "Leg sweep, beats a guard"],
        [["W", "K"], "Flying kick"],
        [["W", "J"], "Hammer fists"],
        [["Space"], `${superName}, with a full honey bar`],
      ],
    },
  ];
};

/** What the touch buttons are called, by the key they stand for. */
const TOUCH_NAMES: Record<string, string> = {
  A: "Left",
  D: "Right",
  W: "Up",
  S: "Down",
  L: "Block",
  J: "Punch",
  K: "Kick",
  Space: "Super",
};

/** All the moves and how to do them. */
export function ControlsScreen({ onBack }: { onBack: () => void }) {
  const thumbs = useCoarsePointer();
  const fighter = useUi((state) => FIGHTERS[state.save.fighter]);
  // friends fight with toys only
  const versus = useUi((state) => state.inRound && state.mode === "versus");
  return (
    <Screen
      size="widest"
      title="Controls"
      onBack={onBack}
      actions={[{ label: "Done", onSelect: onBack }]}
    >
      <div className={s.groups}>
        {groupsFor(fighter, thumbs, versus).map(({ name, rows }) => (
          <section key={name} className={s.group}>
            <h3>{name}</h3>
            <dl>
              {rows.map(([keys, what]) => (
                <div key={what}>
                  <dt>
                    {keys.map((key, i) =>
                      key === "+" ? (
                        <span key={i}>+</span>
                      ) : (
                        <Key key={i}>{thumbs ? (TOUCH_NAMES[key] ?? key) : key}</Key>
                      ),
                    )}
                  </dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      {!thumbs && (
        <p className={s.also}>
          Arrow keys with Z, X and C work too. P pauses, M turns the sound off.
        </p>
      )}
    </Screen>
  );
}
