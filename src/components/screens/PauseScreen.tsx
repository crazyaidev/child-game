import type { Menu } from "@/game/ui-state";
import { Panel } from "../foam/Panel";
import { useGame, useOpen } from "../game-context";
import { Purse } from "../ui/Purse";
import { SoundButton } from "../ui/SoundButton";
import { DifficultyPicker } from "./DifficultyPicker";
import { MenuRows, type MenuRow } from "./MenuRows";
import s from "./PauseScreen.module.css";

type During = Extract<Menu, { kind: "paused" }>["during"];

export function PauseScreen({ during }: { during: During }) {
  const game = useGame();
  const open = useOpen();
  const goOn = () => game.pause(false);
  const controls: MenuRow = {
    icon: "keyboard",
    label: "Controls",
    onSelect: () => open({ kind: "controls", from: { kind: "paused", during } }),
  };
  const rows: Record<During, readonly MenuRow[]> = {
    fight: [
      { icon: "play", label: "Keep fighting", onSelect: goOn },
      { icon: "swap", label: "Start this fight again", onSelect: game.tryAgain },
      controls,
      { icon: "leave", label: "Back to the start", onSelect: game.quit },
    ],
    practice: [
      { icon: "play", label: "Keep practising", onSelect: goOn },
      controls,
      { icon: "leave", label: "Leave practice", onSelect: game.quit },
    ],
    online: [
      { icon: "play", label: "Keep fighting", onSelect: goOn },
      controls,
      { icon: "leave", label: "Leave the match", onSelect: game.quit },
    ],
  };
  return (
    <Panel label="Paused">
      <div className={s.top}>
        <h2>Paused</h2>
        {during === "fight" && <DifficultyPicker />}
        {during === "online" && <p>The match waits for you on both screens.</p>}
      </div>
      <MenuRows rows={rows[during]} />
      <footer className={s.foot}>
        <Purse />
        <SoundButton />
      </footer>
    </Panel>
  );
}
