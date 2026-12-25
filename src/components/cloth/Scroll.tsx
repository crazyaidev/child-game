import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useGame } from "../game-context";
import { cx } from "../ui/class-names";
import cloth from "./cloth.module.css";
import s from "./Scroll.module.css";

export type ScrollSize = "normal" | "wide" | "widest" | "low";

/**
 * The scroll that menus are written on. It hangs at the side of a wide screen, and lies at the bottom of an upright
 * one. A low one is always at the bottom, as wide as the screen.
 */
export function Scroll({
  label,
  size = "normal",
  children,
}: {
  label: string;
  size?: ScrollSize;
  children: ReactNode;
}) {
  const game = useGame();
  const paper = useRef<HTMLElement>(null);

  // the camera keeps the fighters clear of it
  useLayoutEffect(() => {
    game.watchMenu(paper.current);
    return () => game.watchMenu(null);
  }, [game]);

  return (
    <section ref={paper} className={cx(s.scroll, s[size])} aria-label={label}>
      <i className={cx(cloth.pole, s.pole)} aria-hidden />
      <div className={s.paper}>{children}</div>
      <i className={cx(cloth.pole, s.pole)} aria-hidden />
    </section>
  );
}
