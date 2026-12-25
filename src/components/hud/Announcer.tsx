import type { CSSProperties } from "react";
import cloth from "../cloth/cloth.module.css";
import { useUi } from "../game-context";
import { cx } from "../ui/class-names";
import s from "./Announcer.module.css";

/** The big words in the middle, on one pull of a wide brush. */
export function Announcer() {
  const { text, tone, seconds, id } = useUi((state) => state.banner);
  return (
    <div className={s.stage} aria-live="polite">
      {text && (
        <div
          key={id}
          className={cx(s.words, s[tone])}
          style={{ "--time": `${seconds}s` } as CSSProperties}
        >
          <i className={cloth.stroke} aria-hidden />
          <span>{text}</span>
        </div>
      )}
    </div>
  );
}
