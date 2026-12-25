import { FIGHTERS } from "@/game/data/fighters";
import { useGame, useUi } from "../game-context";
import { DifficultyPicker } from "./DifficultyPicker";
import { FighterPicker } from "./FighterPicker";
import { OutfitPicker } from "./OutfitPicker";
import { Screen } from "./Screen";

/** Before the robots: who fights, what he wears, and how hard they try. */
export function SetupScreen() {
  const game = useGame();
  const { shopName } = useUi(({ save }) => FIGHTERS[save.fighter]);
  return (
    <Screen
      title="Pick your fighter"
      onBack={game.showTitle}
      actions={[
        { label: "Start the fight", onSelect: () => game.fight(0) },
        { label: shopName, icon: "shop", onSelect: () => game.shop.open() },
      ]}
    >
      <FighterPicker />
      <OutfitPicker />
      <DifficultyPicker />
    </Screen>
  );
}
