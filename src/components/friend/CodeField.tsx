import { CODE_LENGTH, cleanCode } from "@/game/online/rooms";
import { LetterTiles } from "../foam/LetterTiles";
import s from "./CodeField.module.css";

/** The letters of a room code, on one foam tile each. A whole invitation link can be pasted as well. */
export function CodeField({ code, onChange }: { code: string; onChange: (code: string) => void }) {
  return (
    <label className={s.field}>
      <span className={s.label}>Got a code? Enter it here</span>
      <span className={s.tiles}>
        <LetterTiles hidden text={code.padEnd(CODE_LENGTH)} filled={code.length} />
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
