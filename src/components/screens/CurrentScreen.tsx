import { FriendScreen } from "../friend/FriendScreen";
import { TogetherScreen } from "../friend/TogetherScreen";
import { useOpen, useUi } from "../game-context";
import { ControlsScreen } from "./ControlsScreen";
import { PauseScreen } from "./PauseScreen";
import { ChampionScreen, LostScreen, WonScreen } from "./ResultScreens";
import { SetupScreen } from "./SetupScreen";
import { ShopScreen } from "./ShopScreen";
import { TitleScreen } from "./TitleScreen";

export function CurrentScreen() {
  const open = useOpen();
  const menu = useUi((state) => state.menu);
  switch (menu?.kind) {
    case "title":
      return <TitleScreen />;
    case "setup":
      return <SetupScreen />;
    case "controls":
      return <ControlsScreen onBack={() => open(menu.from)} />;
    case "paused":
      return <PauseScreen during={menu.during} />;
    case "won":
      return <WonScreen {...menu} />;
    case "champion":
      return <ChampionScreen {...menu} />;
    case "lost":
      return <LostScreen {...menu} />;
    case "shop":
      return <ShopScreen tab={menu.tab} picked={menu.picked} />;
    case "friend":
      return <FriendScreen />;
    case "together":
      return <TogetherScreen {...menu} />;
    case undefined:
      return null;
  }
}
