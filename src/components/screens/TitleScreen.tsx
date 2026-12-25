import { useLayoutEffect, useRef } from "react";
import { FIGHTERS } from "@/game/data/fighters";
import { Brush } from "../cloth/Brush";
import cloth from "../cloth/cloth.module.css";
import { useGame, useOpen, useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { Purse } from "../ui/Purse";
import { SoundButton } from "../ui/SoundButton";
import { TextMenu } from "./TextMenu";
import s from "./TitleScreen.module.css";

/** The banner over the door, in the colour of whoever stands next to it. */
export function TitleScreen() {
  const game = useGame();
  const open = useOpen();
  const { dye } = useUi(({ save }) => FIGHTERS[save.fighter]);
  const banner = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    game.watchMenu(banner.current);
    return () => game.watchMenu(null);
  }, [game]);
  return (
    <section
      ref={banner}
      className={s.banner}
      style={{ "--dye": dye } as React.CSSProperties}
      aria-label="Main menu"
    >
      <i className={cx(cloth.pole, s.pole)} aria-hidden />
      <div className={cx(cloth.cloth, cloth.tail, s.cloth)}>
        <Name />
        <div className={s.menu}>
          <TextMenu
            dark
            rows={[
              { label: "Challenge the eight", onSelect: () => game.chooseFor("masters") },
              { label: "Play a friend online", onSelect: () => game.online.goToDoor() },
              { label: "Train", onSelect: () => game.chooseFor("training") },
              { label: "Fight the wooden men", onSelect: () => game.chooseFor("men") },
              { label: "Shop", onSelect: () => game.shop.open() },
              {
                label: "Controls",
                onSelect: () => open({ kind: "controls", from: { kind: "title" } }),
              },
            ]}
          />
          <footer className={s.foot}>
            <Purse />
            <SoundButton />
          </footer>
        </div>
      </div>
    </section>
  );
}

/** The name of the game, written with a brush from top to bottom, and in English next to it. */
export const Name = ({ className }: { className?: string }) => (
  <h1 className={cx(s.name, className)}>
    <Brush text="八大宗師" />
    Eight Masters
  </h1>
);
