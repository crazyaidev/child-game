import { LEVELS } from "@/game/data/levels";
import type { OnlineMode } from "@/game/online/messages";
import type { LevelIndex } from "@/game/types";
import { useClick, useGame, useUi } from "../game-context";
import { FighterPicker } from "../screens/FighterPicker";
import { OutfitPicker } from "../screens/OutfitPicker";
import { Screen } from "../screens/Screen";
import { Segments } from "../ui/Segments";
import s from "./ChoosingScreen.module.css";
import { FriendBar } from "./FriendBar";
import { Waiting } from "./Waiting";
import { friendIn } from "./words";

const MODES: readonly { mode: OnlineMode; name: string; note: string }[] = [
  {
    mode: "versus",
    name: "Each other",
    note: "A toy fight, with soft toys only. Whoever wins two rounds wins.",
  },
  {
    mode: "team",
    name: "The robots",
    note: "Side by side against all three robots, with whatever is in your bags.",
  },
];

/** You are both here: who is who, and what do you play? */
export function ChoosingScreen() {
  const game = useGame();
  const { ready, friend } = useUi((state) => state.online);
  const { online } = game;
  return (
    <Screen
      title="Pick your fighter"
      purse={false}
      onBack={game.showTitle}
      bar={
        <div className={s.friend}>
          <FriendBar meanwhile="Choosing" />
        </div>
      }
      status={ready && <Waiting>Waiting for {friendIn(friend)}</Waiting>}
      actions={[
        ready
          ? { label: "Stop waiting", onSelect: () => online.setReady(false) }
          : { label: "I’m ready", icon: "check", onSelect: () => online.setReady(true) },
      ]}
    >
      <FighterPicker low />
      <OutfitPicker />
      <WhatToPlay />
    </Screen>
  );
}

/** The host decides, and the guest can see it. */
function WhatToPlay() {
  const game = useGame();
  const click = useClick();
  const { host, settings, friend } = useUi((state) => state.online);
  const { online } = game;
  const picked = MODES.findIndex(({ mode }) => mode === settings.mode);
  const { name, note } = MODES[picked];
  const level = LEVELS[settings.level];
  if (!host) {
    return (
      <div className={s.decided}>
        <h3>
          Fight against {name.toLowerCase()}
          {settings.mode === "team" && <span>{level.name}</span>}
        </h3>
        <p>
          {note} {friend?.name || "Your friend"} opened the room, and can change this.
        </p>
      </div>
    );
  }
  return (
    <>
      <Segments
        heading="Fight against"
        options={MODES.map(({ name }) => name)}
        picked={picked}
        onPick={(i) => click(() => online.decide({ mode: MODES[i].mode }))()}
        note={note}
      />
      {settings.mode === "team" && (
        <Segments
          heading="Difficulty"
          options={LEVELS.map(({ name }) => name)}
          picked={settings.level}
          onPick={(i) => click(() => online.decide({ level: i as LevelIndex }))()}
          note={level.note}
        />
      )}
    </>
  );
}
