import type { ReactNode } from "react";
import { cx } from "./class-names";
import s from "./Key.module.css";

/** A key on the keyboard. */
export const Key = ({ children, down = false }: { children: ReactNode; down?: boolean }) => (
  <kbd className={cx(s.key, down && s.down)}>{children}</kbd>
);
