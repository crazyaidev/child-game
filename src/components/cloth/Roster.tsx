import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { FIGHTERS } from "@/game/data/fighters";
import type { FighterId, OutfitId } from "@/game/types";
import { useClick, useGame } from "../game-context";
import { moveWithArrows } from "../screens/keys";
import { cx } from "../ui/class-names";
import { Face } from "../ui/pictures";
import cloth from "./cloth.module.css";
import s from "./Roster.module.css";

/** One banner for every fighter, on a pole along the top of the screen. The one you look at hangs lowest. */
export function Roster<Id extends FighterId>({
  label,
  ids,
  picked,
  wears,
  onPick,
  mark,
  wide,
}: {
  label: string;
  ids: readonly Id[];
  picked: Id;
  wears: (id: Id) => OutfitId;
  onPick: (id: Id) => void;
  /** Something that is stamped or hung on a banner, and what it says to people who can't see it. */
  mark?: (id: Id) => { picture: ReactNode; says: string } | null;
  /** Nothing hangs next to them, so they take the whole width. */
  wide?: boolean;
}) {
  const click = useClick();
  const pole = useRef<HTMLDivElement>(null);
  // the camera keeps the fighters below them
  const game = useGame();
  useLayoutEffect(() => {
    game.watchBanners(pole.current);
    return () => game.watchBanners(null);
  }, [game]);
  // left and right work without pressing Tab first
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (document.activeElement !== document.body) return;
      const flag = pole.current!.querySelector<HTMLElement>("[aria-checked='true']")!;
      flag.focus();
      flag.dispatchEvent(new KeyboardEvent("keydown", { key: event.key, bubbles: true }));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  // on a small screen they go on beyond the edge
  useEffect(() => {
    const flag = pole.current!.querySelector<HTMLElement>("[aria-checked='true']")!;
    const { offsetLeft, offsetWidth } = flag;
    pole.current!.scrollTo({ left: offsetLeft + offsetWidth / 2 - pole.current!.clientWidth / 2 });
  }, [picked]);

  return (
    <div className={cx(s.roster, wide && s.wide)}>
      <i className={cx(cloth.pole, s.pole)} aria-hidden />
      <div
        ref={pole}
        className={s.flags}
        role="radiogroup"
        aria-label={label}
        onKeyDown={(event) => moveWithArrows(event, 1, (button) => button.click())}
      >
        {ids.map((id) => {
          const { name, short, chinese, dye } = FIGHTERS[id];
          const marked = mark?.(id);
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={id === picked}
              aria-label={marked ? `${name}, ${marked.says}` : name}
              tabIndex={id === picked ? 0 : -1}
              className={cx(s.flag, id === picked && s.on)}
              style={{ "--dye": dye } as CSSProperties}
              onClick={click(() => onPick(id))}
            >
              <span className={cx(cloth.cloth, cloth.tail, s.cloth)}>
                <b>{short}</b>
                <span lang="zh-Hant">{chinese}</span>
                <Face of={wears(id)} className={s.face} />
              </span>
              {marked && <span className={s.mark}>{marked.picture}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
