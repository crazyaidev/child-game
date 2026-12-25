import type { CSSProperties } from "react";
import { FIGHTERS, type Strengths } from "@/game/data/fighters";
import type { FighterId } from "@/game/types";
import { cx } from "../ui/class-names";
import s from "./FighterFacts.module.css";
import { Techniques } from "./Techniques";

const STRENGTHS: readonly (readonly [keyof Strengths, string])[] = [
  ["power", "Power"],
  ["speed", "Speed"],
  ["reach", "Reach"],
  ["leap", "Jump"],
  ["defence", "Defence"],
];
const MOST = 5;

/** What makes a fighter different from all the others. With `watch`, he shows a technique when you press it. */
export function FighterFacts({ id, watch }: { id: FighterId; watch?: boolean }) {
  const { specialty, about, strengths, height, weight, dye } = FIGHTERS[id];
  return (
    <div className={s.facts} style={{ "--dye": dye } as CSSProperties}>
      <section>
        <h3>Specialty</h3>
        <p className={s.specialty}>{specialty}</p>
        <p className={s.about}>{about}</p>
      </section>
      <dl className={s.strengths}>
        {STRENGTHS.map(([key, name]) => (
          <div key={key}>
            <dt>{name}</dt>
            <dd role="img" aria-label={`${strengths[key]} out of ${MOST}`}>
              {Array.from({ length: MOST }, (_, i) => (
                <i key={i} className={cx(i < strengths[key] && s.full)} />
              ))}
            </dd>
          </div>
        ))}
        <div className={s.body}>
          <dt>Build</dt>
          <dd>
            {height} cm, {weight} kg
          </dd>
        </div>
      </dl>
      <Techniques id={id} watch={watch} />
    </div>
  );
}
