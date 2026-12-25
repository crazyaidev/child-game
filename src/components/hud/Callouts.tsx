import { useState } from "react";
import { useUi } from "../game-context";
import { cx } from "../ui/class-names";
import s from "./Callouts.module.css";

/** Under the health bars: how many hits in a row, and hints about what just happened. */
export function Callouts() {
  const combo = useUi((state) => state.combo);
  const text = useUi((state) => state.callout);
  const partner = useUi((state) => state.partner !== null);
  // the last words stay while they fade out
  const [last, setLast] = useState(text);
  if (text && text !== last) setLast(text);
  return (
    <div className={cx(s.callouts, partner && s.lower)}>
      {combo > 1 && (
        <p key={combo} className={s.combo}>
          <b>{combo}</b> hits
        </p>
      )}
      <p className={cx(s.hint, !!text && s.on)}>{text || last}</p>
    </div>
  );
}
