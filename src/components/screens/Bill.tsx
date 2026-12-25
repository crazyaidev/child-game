import type { Receipt } from "@/game/ui-state";
import { Coin } from "../ui/Coin";
import s from "./Bill.module.css";

/** What a match paid, line by line. */
export function Bill({ receipt }: { receipt: Receipt }) {
  return (
    <dl className={s.bill}>
      {receipt.rows.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      <div className={s.sum}>
        <dt>Credits earned</dt>
        <dd>
          <Coin />
          {receipt.total}
        </dd>
      </div>
    </dl>
  );
}
