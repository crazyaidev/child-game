import { cx } from "../ui/class-names";
import s from "./LetterTiles.module.css";
import { tilePath } from "./shape";

const SIZE = 80;
const DEPTH = 8;

/** Big letters on foam tiles that lock together, for the logo and for room codes. */
export function LetterTiles({
  text,
  colours = ["blue", "red", "yellow", "green"],
  filled = text.length,
  hidden,
  className,
}: {
  text: string;
  colours?: readonly ("blue" | "red" | "yellow" | "green")[];
  /** How many tiles have their colour already. The others are still blank foam. */
  filled?: number;
  /** From screen readers, when something else says the same. */
  hidden?: boolean;
  className?: string;
}) {
  const last = text.length - 1;
  return (
    <svg
      className={cx(s.tiles, className)}
      viewBox={`0 0 ${text.length * SIZE} ${SIZE + DEPTH}`}
      {...(hidden ? { "aria-hidden": true } : { role: "img", "aria-label": text })}
    >
      {[...text].map((letter, i) => {
        const outline = tilePath(SIZE, SIZE, {
          left: i > 0 ? "notch" : "flat",
          right: i < last ? "knob" : "flat",
        });
        const colour = i < filled ? colours[i % colours.length] : "blank";
        return (
          <g key={i} className={s[colour]} transform={`translate(${i * SIZE} 0)`}>
            <path className={s.side} d={outline} transform={`translate(0 ${DEPTH})`} />
            <path className={s.face} d={outline} />
            <text x={SIZE / 2 + (i > 0 ? 6 : -1) - (i < last ? 3 : 0)} y={SIZE / 2 + 20}>
              {letter}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
