import { useId } from "react";
import { moveWithArrows } from "../screens/keys";
import { cx } from "./class-names";
import s from "./Segments.module.css";

/** A row of choices, of which one is always picked. */
export function Segments({
  heading,
  options,
  picked,
  onPick,
  note,
}: {
  heading: string;
  options: readonly string[];
  picked: number;
  onPick: (index: number) => void;
  note?: string;
}) {
  const id = useId();
  return (
    <div>
      <h3 className={s.heading} id={id}>
        {heading}
      </h3>
      <div
        className={s.row}
        role="radiogroup"
        aria-labelledby={id}
        onKeyDown={(event) => moveWithArrows(event, 1, (button) => button.click())}
      >
        {options.map((option, i) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={i === picked}
            tabIndex={i === picked ? 0 : -1}
            className={cx(s.option, i === picked && s.on)}
            onClick={() => onPick(i)}
          >
            {option}
          </button>
        ))}
      </div>
      {note && <p className={s.note}>{note}</p>}
    </div>
  );
}
