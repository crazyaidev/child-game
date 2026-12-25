import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useGame } from "../game-context";
import { cx } from "../ui/class-names";
import s from "./Panel.module.css";

export type PanelSize = "normal" | "wide" | "widest";

/** The mat that menus lie on. It docks to the side of a wide screen, and to the bottom of an upright one. */
export function Panel({
  label,
  size = "normal",
  children,
}: {
  label: string;
  size?: PanelSize;
  children: ReactNode;
}) {
  const game = useGame();
  const mat = useRef<HTMLElement>(null);

  // the camera keeps the fighters clear of it
  useLayoutEffect(() => {
    game.watchMenu(mat.current);
    return () => game.watchMenu(null);
  }, [game]);

  return (
    <section ref={mat} className={cx(s.panel, s[size])} aria-label={label}>
      <i className={s.edge} aria-hidden />
      {children}
    </section>
  );
}
