import { FIGHTERS } from "@/game/data/fighters";
import type { Menu as MenuState, Receipt } from "@/game/ui-state";
import { useGame, useUi } from "../game-context";
import { Coin } from "../ui/Coin";
import { DifficultyPicker } from "./DifficultyPicker";
import { Menu, type MenuAction } from "./Menu";

type Props<Kind extends MenuState["kind"]> = Extract<MenuState, { kind: Kind }>;

export function WonMenu({ foe, next, receipt }: Props<"won">) {
  const game = useGame();
  return (
    <Menu
      title={`${foe} is wound down`}
      text={`Next up is ${next.name}. ${next.tip}`}
      actions={[
        { label: `Fight ${next.name}`, onSelect: () => game.fight(game.round + 1) },
        useShopAction(),
      ]}
    >
      <Bill receipt={receipt} />
    </Menu>
  );
}

export function ChampionMenu({ seconds, bestSeconds, bestCombo, receipt }: Props<"champion">) {
  const game = useGame();
  const combo = bestCombo === 1 ? "1 hit" : `${bestCombo} hits`;
  return (
    <Menu
      title="The playroom is yours"
      text={`All three robots wound down in ${seconds} seconds. Longest combo: ${combo}. Your best time: ${bestSeconds} seconds.`}
      actions={[
        { label: "Play again", onSelect: () => game.fight(0) },
        useShopAction(),
        { label: "Back to the start", onSelect: game.showTitle },
      ]}
    >
      <Bill receipt={receipt} />
      <DifficultyPicker />
    </Menu>
  );
}

export function LostMenu({ foe, tip, receipt }: Props<"lost">) {
  const game = useGame();
  return (
    <Menu
      title="Out of puff"
      text={`${foe} wins this one. ${tip}`}
      actions={[
        { label: "Try again", onSelect: game.tryAgain },
        useShopAction(),
        { label: "Back to the start", onSelect: game.showTitle },
      ]}
    >
      <Bill receipt={receipt} />
      <DifficultyPicker />
    </Menu>
  );
}

function useShopAction(): MenuAction {
  const game = useGame();
  const label = useUi(({ save }) => FIGHTERS[save.fighter].shopName);
  return { label, onSelect: () => game.shop.open() };
}

/** What the round paid, line by line. */
function Bill({ receipt }: { receipt: Receipt }) {
  return (
    <dl className="bill">
      {receipt.rows.map(({ label, value }) => [
        <dt key={label}>{label}</dt>,
        <dd key={`${label} value`}>{value}</dd>,
      ])}
      <dt className="sum">Credits earned</dt>
      <dd className="sum">
        <Coin />
        {receipt.total}
      </dd>
    </dl>
  );
}
