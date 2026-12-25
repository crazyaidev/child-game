import type { CSSProperties } from "react";
import { useUi } from "../game-context";
import { cx } from "../ui/class-names";
import s from "./Announcer.module.css";

/** The big words, on a strip of the mat that rolls out across the screen. */
export function Announcer() {
  const { text, tone, seconds, id } = useUi((state) => state.banner);
  return (
    <div className={s.stage} aria-live="polite">
      {text && (
        <div
          key={id}
          className={cx(s.strip, s[tone])}
          style={{ "--time": `${seconds}s` } as CSSProperties}
        >
          <span>{text}</span>
        </div>
      )}
    </div>
  );
}
