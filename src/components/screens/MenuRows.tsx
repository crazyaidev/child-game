import { useEffect, useRef } from "react";
import { useClick } from "../game-context";
import { cx } from "../ui/class-names";
import { Icon } from "../ui/Icon";
import type { IconName } from "../ui/icons";
import { moveWithArrows, useEnter } from "./keys";
import s from "./MenuRows.module.css";

export interface MenuRow {
  icon: IconName;
  label: string;
  note?: string;
  onSelect: () => void;
}

/** A list of things to do. The first is the obvious one: it is lit, and Enter picks it. */
export function MenuRows({ rows }: { rows: readonly MenuRow[] }) {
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
    <ul className={s.rows} ref={list} onKeyDown={(event) => moveWithArrows(event)}>
      {rows.map(({ icon, label, note, onSelect }) => (
        <li key={label}>
          <button type="button" className={cx(s.row, !note && s.plain)} onClick={click(onSelect)}>
            <Icon name={icon} size={28} />
            <span>
              {label}
              {note && <small>{note}</small>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
