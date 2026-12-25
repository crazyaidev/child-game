import { cleanName, NAME_LENGTH } from "@/game/online/messages";
import { useGame, useUi } from "../game-context";
import s from "./NameField.module.css";

/** What your friend will see. It stays in this browser until you are connected. */
export function NameField() {
  const game = useGame();
  const name = useUi((state) => state.save.name);
  return (
    <label className={s.field}>
      <span className={s.label}>
        Your name <span>if you like</span>
      </span>
      <input
        className={s.input}
        value={name}
        maxLength={NAME_LENGTH * 2}
        onChange={({ target }) => game.keep({ ...game.save, name: cleanName(target.value) })}
        autoComplete="nickname"
        spellCheck={false}
        enterKeyHint="done"
      />
    </label>
  );
}
