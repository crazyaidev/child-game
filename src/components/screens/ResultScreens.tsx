import { FIGHTERS } from "@/game/data/fighters";
import type { Menu, Receipt } from "@/game/ui-state";
import { useGame, useUi } from "../game-context";
import { Coin } from "../ui/Coin";
import { Portrait } from "../ui/pictures";
import { DifficultyPicker } from "./DifficultyPicker";
import s from "./ResultScreens.module.css";
import { Screen, type ScreenAction } from "./Screen";

type Props<Kind extends Menu["kind"]> = Extract<Menu, { kind: Kind }>;

export function WonScreen({ foe, next, receipt }: Props<"won">) {
  const game = useGame();
  return (
    <Screen
      title={`${foe} is wound down`}
      actions={[
        { label: `Fight ${next.name}`, onSelect: () => game.fight(game.match.round + 1) },
        useShopAction(),
      ]}
    >
      <Bill receipt={receipt} />
      <div className={s.next}>
        <Portrait of={next.kind} className={s.portrait} />
        <div>
          <h3>Next up: {next.name}</h3>
          <p>{next.tip}</p>
        </div>
      </div>
    </Screen>
  );
}

export function ChampionScreen({ seconds, bestSeconds, bestCombo, receipt }: Props<"champion">) {
  const game = useGame();
  return (
    <Screen
      title="The playroom is yours"
      text="All three robots are wound down."
      actions={[
        { label: "Play again", onSelect: () => game.fight(0) },
        useShopAction(),
        { label: "Back to the start", onSelect: game.showTitle },
      ]}
    >
      <dl className={s.records}>
        <Record label="Your time" value={`${seconds} s`} />
        <Record label="Best time" value={`${bestSeconds} s`} />
        <Record label="Longest combo" value={bestCombo === 1 ? "1 hit" : `${bestCombo} hits`} />
      </dl>
      <Bill receipt={receipt} />
      <DifficultyPicker />
    </Screen>
  );
}

const Record = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dd>{value}</dd>
    <dt>{label}</dt>
  </div>
);

export function LostScreen({ foe, tip, receipt }: Props<"lost">) {
  const game = useGame();
  return (
    <Screen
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
    </Screen>
  );
}

function useShopAction(): ScreenAction {
  const game = useGame();
  const label = useUi(({ save }) => FIGHTERS[save.fighter].shopName);
  return { label, icon: "shop", onSelect: () => game.shop.open() };
}

/** What the round paid, line by line. */
export function Bill({ receipt }: { receipt: Receipt }) {
  return (
    <dl className={s.bill}>
      {receipt.rows.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      <div className={s.sum}>
        <dt>Credits earned</dt>
        <dd>
          <Coin />
          {receipt.total}
        </dd>
      </div>
    </dl>
  );
}
