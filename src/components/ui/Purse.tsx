import { useUi } from "../game-context";
import { Coin } from "./Coin";

/** The credits he has. The number runs for a moment when it changes. */
export function Purse() {
  const credits = useUi((state) => state.shownCredits);
  return (
    <span className="purse">
      <Coin />
      <b>{credits}</b>
      <span className="sr-only"> credits</span>
    </span>
  );
}
