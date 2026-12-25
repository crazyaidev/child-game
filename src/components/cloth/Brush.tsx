import { cx } from "../ui/class-names";
import cloth from "./cloth.module.css";

/** Characters written with a brush, one below the other. Whatever they say is there in English too. */
export const Brush = ({ text, className }: { text: string; className?: string }) => (
  <span lang="zh-Hant" aria-hidden className={cx(cloth.brush, className)}>
    {[...text].map((sign, i) => (
      <span key={i}>{sign}</span>
    ))}
  </span>
);
