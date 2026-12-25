import { cleanCode } from "@/game/online/rooms";
import s from "./CodeField.module.css";
import { CodeTiles } from "./CodeTiles";

/** Where you enter a room code, one letter on each tile. A whole invitation link can be pasted as well. */
export function CodeField({ code, onChange }: { code: string; onChange: (code: string) => void }) {
  return (
    <label className={s.field}>
      <span className={s.label}>Got a code? Enter it here</span>
      <span className={s.tiles}>
        <CodeTiles hidden code={code} />
        <input
          value={code}
          onChange={({ target }) => onChange(cleanCode(target.value.split("room=").pop()!))}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
        />
      </span>
    </label>
  );
}
