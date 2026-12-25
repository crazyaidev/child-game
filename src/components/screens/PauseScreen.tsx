import { Panel } from "../foam/Panel";
import { useGame, useOpen } from "../game-context";
import { Purse } from "../ui/Purse";
import { SoundButton } from "../ui/SoundButton";
import { DifficultyPicker } from "./DifficultyPicker";
import { MenuRows, type MenuRow } from "./MenuRows";
import s from "./PauseScreen.module.css";

export function PauseScreen({ practice }: { practice: boolean }) {
  const game = useGame();
  const open = useOpen();
  const controls: MenuRow = {
    icon: "keyboard",
    label: "Controls",
    onSelect: () => open({ kind: "controls", from: { kind: "paused", practice } }),
  };
  return (
    <Panel label="Paused">
      <div className={s.top}>
        <h2>Paused</h2>
        {!practice && <DifficultyPicker />}
      </div>
      <MenuRows
        rows={
          practice
            ? [
                { icon: "play", label: "Keep practising", onSelect: () => game.pause(false) },
                controls,
                { icon: "leave", label: "Leave practice", onSelect: game.quit },
              ]
            : [
                { icon: "play", label: "Keep fighting", onSelect: () => game.pause(false) },
                { icon: "swap", label: "Start this fight again", onSelect: game.tryAgain },
                controls,
                { icon: "leave", label: "Back to the start", onSelect: game.quit },
              ]
        }
      />
      <footer className={s.foot}>
        <Purse />
        <SoundButton />
      </footer>
    </Panel>
  );
}
