import { FIGHTERS } from "@/game/data/fighters";
import { LetterTiles } from "../foam/LetterTiles";
import { Panel } from "../foam/Panel";
import { useGame, useOpen, useUi } from "../game-context";
import { Purse } from "../ui/Purse";
import { SoundButton } from "../ui/SoundButton";
import { useCoarsePointer } from "../use-coarse-pointer";
import { MenuRows } from "./MenuRows";
import s from "./TitleScreen.module.css";

export function TitleScreen() {
  const game = useGame();
  const open = useOpen();
  const thumbs = useCoarsePointer();
  const { goods, shopName } = useUi(({ save }) => FIGHTERS[save.fighter]);
  return (
    <Panel label="Main menu">
      <div className={s.logo}>
        <Logo />
      </div>
      <MenuRows
        rows={[
          {
            icon: "robot",
            label: "Fight the robots",
            note: "Three fights, each one tougher",
            onSelect: () => open({ kind: "setup" }),
          },
          {
            icon: "friends",
            label: "Play with a friend",
            note: "Online, with or against each other",
            onSelect: () => game.online.goToDoor(),
          },
          {
            icon: "practice",
            label: "Practice",
            note: "Every move, on a robot that waits",
            onSelect: () => game.train(),
          },
          {
            icon: "shop",
            label: shopName,
            note: `Your credits, for ${goods}`,
            onSelect: () => game.shop.open(),
          },
          {
            icon: thumbs ? "tap" : "keyboard",
            label: "Controls",
            note: "All the moves and how to do them",
            onSelect: () => open({ kind: "controls", from: { kind: "title" } }),
          },
        ]}
      />
      <footer className={s.foot}>
        <Purse />
        <SoundButton />
      </footer>
    </Panel>
  );
}

export const Logo = ({ filled }: { filled?: number }) => (
  <h1 className={s.name}>
    Bear Hoodie
    <LetterTiles text="BRAWL" filled={filled} className={s.tiles} />
  </h1>
);
