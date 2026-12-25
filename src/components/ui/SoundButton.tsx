import { useGame, useUi } from "../game-context";
import { IconButton } from "./Button";

export function SoundButton({ className }: { className?: string }) {
  const game = useGame();
  const on = useUi((state) => state.soundOn);
  return (
    <IconButton
      className={className}
      icon={on ? "soundOn" : "soundOff"}
      label="Sound"
      aria-pressed={on}
      onClick={(event) => {
        // or Space, the super move, would press it again
        event.currentTarget.blur();
        game.toggleSound();
      }}
    />
  );
}
