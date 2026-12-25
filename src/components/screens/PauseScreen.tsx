import { FIGHTERS } from "@/game/data/fighters";
import type { Menu } from "@/game/ui-state";
import { Scroll } from "../cloth/Scroll";
import { useGame, useOpen, useUi } from "../game-context";
import { Techniques } from "../moves/Techniques";
import { SoundButton } from "../ui/SoundButton";
import { DifficultyPicker } from "./DifficultyPicker";
import s from "./PauseScreen.module.css";
import { TextMenu, type TextMenuRow } from "./TextMenu";

type During = Extract<Menu, { kind: "paused" }>["during"];

export function PauseScreen({ during }: { during: During }) {
  const game = useGame();
  const open = useOpen();
  const fighter = useUi((state) => state.save.fighter);
  const padded = useUi((state) => state.padded);
  const goOn = () => game.pause(false);
  const controls: TextMenuRow = {
    label: "Controls",
    onSelect: () => open({ kind: "controls", from: { kind: "paused", during } }),
  };
  const rows: Record<During, readonly TextMenuRow[]> = {
    masters: [
      { label: "Keep fighting", onSelect: goOn },
      { label: "Start the match again", onSelect: game.tryAgain },
      controls,
      { label: "Leave the match", onSelect: game.quit },
    ],
    men: [
      { label: "Keep fighting", onSelect: goOn },
      { label: "Start this fight again", onSelect: game.tryAgain },
      controls,
      { label: "Leave the fight", onSelect: game.quit },
    ],
    training: [
      { label: "Keep training", onSelect: goOn },
      controls,
      { label: "Stop training", onSelect: game.quit },
    ],
    online: [
      { label: "Keep fighting", onSelect: goOn },
      controls,
      { label: "Leave the match", onSelect: game.quit },
    ],
  };
  return (
    <Scroll label="Paused">
      <header className={s.head}>
        <h2>Paused</h2>
        <SoundButton />
      </header>
      <TextMenu rows={rows[during]} />
      <div className={s.more}>
        {during === "online" && <p>The match waits for you on both screens.</p>}
        {(during === "men" || during === "masters") && <DifficultyPicker />}
        {!padded && (
          <Techniques
            id={fighter}
            heading={`Techniques of ${FIGHTERS[fighter].name.replace("The", "the")}`}
          />
        )}
      </div>
    </Scroll>
  );
}
