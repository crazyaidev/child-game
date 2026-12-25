import { FIGHTERS, type Fighter } from "@/game/data/fighters";
import { useUi } from "../game-context";
import { useCoarsePointer } from "../use-coarse-pointer";

type Row = readonly [keys: readonly string[], what: string];

const rowsFor = ({ gearWord, superName }: Fighter, thumbs: boolean): readonly Row[] => [
  [["A", "D"], "Walk"],
  [["W"], "Jump"],
  [["S"], "Duck, under high swings"],
  [["L"], "Hold to block"],
  [["J", "J", "J"], "Jab, cross, uppercut"],
  [["K", "K"], "Front kick, spin kick"],
  [["S", "K"], "Leg sweep, beats a guard"],
  [["W", "K"], "Flying kick"],
  [["W", "J"], "Hammer fists"],
  [["Q"], thumbs ? `Tap a ${gearWord} to hold it` : `Swap ${gearWord}s, or press 1 to 4`],
  [["J"], `With a ${gearWord}: swing or throw it`],
  [["S", "J"], `With a ${gearWord}: trip them up`],
  [["Space"], `${superName}, with a full honey bar`],
];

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
export function KeyList() {
  const thumbs = useCoarsePointer();
  const fighter = useUi((state) => FIGHTERS[state.save.fighter]);
  const gearButton = fighter.gearWord === "tool" ? "Tool" : "Toy";
  return (
    <>
      <dl id="list" className={thumbs ? "thumbs" : undefined}>
        {rowsFor(fighter, thumbs).map(([keys, what]) => {
          // three times the same button takes too much room on a phone
          const shown = thumbs && keys.length === 3 ? keys.slice(0, 1) : keys;
          return [
            <dt key={what}>
              {shown.map((key, i) => (
                <kbd key={i}>{thumbs ? (TOUCH_NAMES[key] ?? gearButton) : key}</kbd>
              ))}
            </dt>,
            <dd key={`${what} text`}>{what}</dd>,
          ];
        })}
      </dl>
      {!thumbs && (
        <p id="also">Arrow keys with Z, X and C work too. P pauses, M turns the sound off.</p>
      )}
    </>
  );
}
