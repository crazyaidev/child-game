import type { Menu } from "@/game/ui-state";
import { useGame, useUi } from "../game-context";
import { Bill } from "../screens/Bill";
import { Screen } from "../screens/Screen";
import { FriendBar } from "./FriendBar";
import { Problem } from "./Problem";
import { Waiting } from "./Waiting";
import { Friend, friendIn } from "./words";

/** The end of a match with a friend. The next one is a button away, if he is still there. */
export function TogetherScreen({ won, foe, wins, receipt }: Extract<Menu, { kind: "together" }>) {
  const game = useGame();
  const { online } = game;
  const { stage, friend, ready, problem } = useUi((state) => state.online);
  const leave = { label: "Back to the start", onSelect: game.showTitle };
  const again = ready
    ? { label: "Stop waiting", onSelect: () => online.setReady(false) }
    : { label: "Play again", onSelect: () => online.setReady(true) };
  const here = stage === "together";
  const [title, text] = foe
    ? won
      ? ["The way through the hall is free", "Together you have beaten all three wooden men."]
      : [`${foe} wins`, "He was too much, even for two."]
    : [won ? "You win" : `${Friend(friend)} wins`, score(wins)];
  return (
    <Screen
      title={title}
      text={text}
      status={here && ready && <Waiting>Waiting for {friendIn(friend)}</Waiting>}
      actions={
        here ? [again, { label: "Change fighters", onSelect: online.choose }, leave] : [leave]
      }
    >
      <Bill receipt={receipt} />
      {here && <FriendBar meanwhile="Still here" />}
      {problem && <Problem problem={problem} friend={friend} />}
    </Screen>
  );
}

/** Whoever wins has two rounds, so only the other number is news. */
const score = (wins: readonly [number, number]) =>
  Math.min(...wins) ? "Two rounds to one." : "Two rounds to none.";
