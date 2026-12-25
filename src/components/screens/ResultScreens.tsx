import type { Menu } from "@/game/ui-state";
import { useGame } from "../game-context";
import { Face } from "../ui/pictures";
import { Bill } from "./Bill";
import { DifficultyPicker } from "./DifficultyPicker";
import s from "./ResultScreens.module.css";
import { Screen, type ScreenAction } from "./Screen";

/* After a round against the wooden men. */

type Props<Kind extends Menu["kind"]> = Extract<Menu, { kind: Kind }>;

export function WonScreen({ foe, next, receipt }: Props<"won">) {
  const game = useGame();
  return (
    <Screen
      title={`${foe} is beaten`}
      actions={[
        {
          label: `Fight ${next.name.replace("The", "the")}`,
          onSelect: () => game.fight(game.match.round + 1),
        },
        useShopAction(),
      ]}
    >
      <Bill receipt={receipt} />
      <div className={s.next}>
        <Face of={next.kind} className={s.face} />
        <div>
          <h3>{next.name} comes next</h3>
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
      title="The way through the hall is free"
      text="All three wooden men are beaten."
      actions={[
        { label: "Fight them again", onSelect: () => game.fight(0) },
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
    <dt>{label}</dt>
    <dd>{value}</dd>
  </div>
);

export function LostScreen({ foe, tip, receipt }: Props<"lost">) {
  const game = useGame();
  return (
    <Screen
      title={`${foe} wins`}
      text={tip}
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

export function useShopAction(): ScreenAction {
  const game = useGame();
  return { label: "Shop", onSelect: () => game.shop.open() };
}
