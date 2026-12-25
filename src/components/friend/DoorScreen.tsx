import { CODE_LENGTH } from "@/game/online/rooms";
import { useGame, useUi } from "../game-context";
import { Screen } from "../screens/Screen";
import { CodeField } from "./CodeField";
import { NameField } from "./NameField";
import { Problem } from "./Problem";

/** Two ways to find each other: open a room, or go into one with its code. */
export function DoorScreen() {
  const game = useGame();
  const { code, problem, friend } = useUi((state) => state.online);
  const { online } = game;
  const complete = code.length === CODE_LENGTH;
  const open = { label: "Open a room", onSelect: online.open };
  const join = { label: "Join the room", onSelect: () => online.join(code) };
  const cannot = problem === "unsupported";
  return (
    <Screen
      title="Play a friend online"
      text="Each on your own screen, wherever you are. One opens a room, the other joins it."
      purse={false}
      onBack={game.showTitle}
      actions={cannot ? [] : complete ? [join, open] : [open]}
    >
      {problem && <Problem problem={problem} friend={friend} />}
      {!cannot && (
        <>
          <CodeField code={code} onChange={online.typeCode} />
          <NameField />
        </>
      )}
    </Screen>
  );
}
