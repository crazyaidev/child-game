import { FIGHTERS } from "@/game/data/fighters";
import { sealText } from "@/game/ladder";
import type { MasterId } from "@/game/types";
import { cx } from "../ui/class-names";
import { Brush } from "./Brush";
import cloth from "./cloth.module.css";

/** The red stamp of a master. You get it when you have beaten him. */
export const Seal = ({ of, className }: { of: MasterId; className?: string }) => (
  <span
    className={cx(cloth.seal, className)}
    role="img"
    aria-label={`The seal of ${FIGHTERS[of].name}`}
  >
    <Brush text={sealText(of)} />
  </span>
);
