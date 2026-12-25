import { useUi } from "../game-context";
import { LABELS, STICK } from "../moves/labels";
import { MoveList } from "../moves/MoveList";
import { Key } from "../ui/Key";
import s from "./ControlsScreen.module.css";
import { Screen } from "./Screen";

/** Keys pressed one after the other, or held together when there is a plus between them. */
type Row = readonly [keys: readonly string[], what: string];

/** All the moves and how to do them. */
export function ControlsScreen({ onBack }: { onBack: () => void }) {
  const device = useUi((state) => state.device);
  const fighter = useUi((state) => state.save.fighter);
  const padded = useUi((state) => state.inRound && state.padded);
  const gear = useUi((state) => state.save.kit[state.save.fighter].carries.length > 0) || padded;
  const { ahead, back, up, down } = STICK[device];
  const label = LABELS[device];
  const basics: readonly Row[] = [
    [[back, ahead], "Walk. Twice in a row is a dash"],
    [[up], "Jump"],
    [[down], "Duck"],
    [[back], "Hold it to guard"],
    [[down, "+", back], "Guard against low hits"],
    ...(gear ? ([[[label.swap], "Take out the next piece of gear"]] as const) : []),
  ];
  const tips = padded
    ? [
        "In a practice bout both have the same padded gear, and nobody is thrown.",
        "Punches swing it light or hard. Kicks swing it low, or hard.",
      ]
    : [
        "A throw gets through any guard.",
        "Hits from the air have to be guarded standing, sweeps ducking.",
        "A light hit can go straight on into a heavy one, that into a technique, and that into the super move.",
        "Every hit you land or guard fills the bar for the super move.",
      ];
  return (
    <Screen
      size="widest"
      title="Controls"
      purse={false}
      onBack={onBack}
      actions={[{ label: "Done", onSelect: onBack }]}
    >
      <div className={s.columns}>
        <div>
          <section>
            <h3>Move and guard</h3>
            <dl className={s.rows}>
              {basics.map(([keys, what]) => (
                <div key={what}>
                  <dt>
                    {keys.map((key, i) =>
                      key === "+" ? <span key={i}>+</span> : <Key key={i}>{key}</Key>,
                    )}
                  </dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section>
            <h3>Good to know</h3>
            <ul className={s.tips}>
              {tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
              {device === "keys" && (
                <li>
                  The arrow keys work too, with Z, X, C, V, F and G. P pauses, and M turns the sound
                  off. A game controller works as soon as you press a button on it.
                </li>
              )}
            </ul>
          </section>
        </div>
        <div>
          <MoveList id={fighter} gear={padded ? "stick" : undefined} />
        </div>
      </div>
    </Screen>
  );
}
