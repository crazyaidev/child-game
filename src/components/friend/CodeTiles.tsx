import { CODE_LENGTH } from "@/game/online/rooms";
import { cx } from "../ui/class-names";
import s from "./CodeTiles.module.css";

/** The letters of a room code, one on each tile. */
export const CodeTiles = ({ code, hidden }: { code: string; hidden?: boolean }) => (
  <span
    className={s.tiles}
    {...(hidden ? { "aria-hidden": true } : { role: "img", "aria-label": [...code].join(" ") })}
  >
    {Array.from({ length: CODE_LENGTH }, (_, i) => (
      <b key={i} className={cx(code[i] && s.filled)}>
        {code[i]}
      </b>
    ))}
  </span>
);
