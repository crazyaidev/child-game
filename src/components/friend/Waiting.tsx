import type { ReactNode } from "react";
import s from "./Waiting.module.css";

/** Something is on its way: three knobs of foam that hop one after the other. */
export const Waiting = ({ children }: { children: ReactNode }) => (
  <p className={s.waiting} role="status">
    <span className={s.knobs} aria-hidden>
      <i />
      <i />
      <i />
    </span>
    {children}
  </p>
);
