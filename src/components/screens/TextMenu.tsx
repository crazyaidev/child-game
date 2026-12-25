import { useEffect, useRef } from "react";
import cloth from "../cloth/cloth.module.css";
import { useClick } from "../game-context";
import { cx } from "../ui/class-names";
import { moveWithArrows, useEnter } from "./keys";
import s from "./TextMenu.module.css";

export interface TextMenuRow {
  label: string;
  onSelect: () => void;
}

/** A list of things to do. The first is the obvious one: Enter picks it. A brush stroke lies under the one you are at. */
export function TextMenu({ rows, dark }: { rows: readonly TextMenuRow[]; dark?: boolean }) {
  const click = useClick();
  const list = useRef<HTMLUListElement>(null);
  useEnter(click(rows[0].onSelect));

  // the arrow keys work without pressing Tab first
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      if (document.activeElement !== document.body) return;
      const buttons = list.current!.querySelectorAll("button");
      buttons[event.key === "ArrowDown" ? Math.min(1, buttons.length - 1) : 0].focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <ul
      className={cx(s.rows, dark && s.dark)}
      ref={list}
      onKeyDown={(event) => moveWithArrows(event)}
    >
      {rows.map(({ label, onSelect }) => (
        <li key={label}>
          <button type="button" onClick={click(onSelect)}>
            <i className={cx(cloth.stroke, s.stroke)} aria-hidden />
            <span>{label}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
