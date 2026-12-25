import { useUi } from "../game-context";
import { PauseMenu } from "./PauseMenu";
import { ChampionMenu, LostMenu, WonMenu } from "./ResultMenus";
import { ShopMenu } from "./ShopMenu";
import { TitleMenu } from "./TitleMenu";

export function CurrentMenu() {
  const menu = useUi((state) => state.menu);
  switch (menu?.kind) {
    case "title":
      return <TitleMenu />;
    case "paused":
      return <PauseMenu practice={menu.practice} />;
    case "won":
      return <WonMenu {...menu} />;
    case "champion":
      return <ChampionMenu {...menu} />;
    case "lost":
      return <LostMenu {...menu} />;
    case "shop":
      return <ShopMenu tab={menu.tab} picked={menu.picked} />;
    case undefined:
      return null;
  }
}
