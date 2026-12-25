import { useUi } from "../game-context";
import { Coin } from "./Coin";
import s from "./Purse.module.css";

/** The credits he has. The number runs for a moment when it changes. */
export function Purse() {
  const credits = useUi((state) => state.shownCredits);
  return (
    <span className={s.purse}>
      <Coin />
      <b>{credits}</b>
      <span className="sr-only"> credits</span>
    </span>
  );
}
