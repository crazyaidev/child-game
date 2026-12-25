import { useGame } from "../game-context";
import { DifficultyPicker } from "./DifficultyPicker";
import { KeyList } from "./KeyList";
import { Menu } from "./Menu";

export function PauseMenu({ practice }: { practice: boolean }) {
  const game = useGame();
  return (
    <Menu
      title="Paused"
      text="Take a breath. The robot will wait."
      actions={[
        { label: "Keep fighting", onSelect: () => game.pause(false) },
        { label: practice ? "Leave practice" : "Back to the start", onSelect: game.quit },
      ]}
      footer={<KeyList />}
    >
      {!practice && <DifficultyPicker />}
    </Menu>
  );
}
