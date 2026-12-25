import { FIGHTERS } from "@/game/data/fighters";
import { useGame, useUi } from "../game-context";
import { DifficultyPicker } from "./DifficultyPicker";
import { FighterPicker } from "./FighterPicker";
import { KeyList } from "./KeyList";
import { Menu } from "./Menu";

export function TitleMenu() {
  const game = useGame();
  const fighter = useUi((state) => state.save.fighter);
  const { goods, shopName } = FIGHTERS[fighter];
  return (
    <Menu
      kind="title"
      title="Bear Hoodie Brawl"
      text={`Three wind-up robots have taken over the playroom. Win credits, then spend them on ${goods}.`}
      page={fighter}
      actions={[
        { label: "Start the fight", onSelect: () => game.fight(0) },
        { label: shopName, onSelect: () => game.shop.open() },
        { label: "Practice the moves", onSelect: () => game.train() },
      ]}
      footer={<KeyList />}
    >
      <FighterPicker />
      <DifficultyPicker />
    </Menu>
  );
}
