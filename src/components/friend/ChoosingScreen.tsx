import { FIGHTER_IDS } from "@/game/data/fighters";
import { LEVELS } from "@/game/data/levels";
import type { OnlineMode } from "@/game/online/messages";
import type { LevelIndex } from "@/game/types";
import { Roster } from "../cloth/Roster";
import { useClick, useGame, useUi } from "../game-context";
import { FighterFacts } from "../moves/FighterFacts";
import { OutfitPicker } from "../screens/OutfitPicker";
import { Screen, type ScreenAction } from "../screens/Screen";
import { fetchText } from "../screens/SelectScreen";
import { Segments } from "../ui/Segments";
import { FriendBar } from "./FriendBar";
import s from "./RoomScreens.module.css";
import { Waiting } from "./Waiting";
import { friendIn } from "./words";

const MODES: readonly { mode: OnlineMode; name: string; note: string }[] = [
  {
    mode: "versus",
    name: "Each other",
    note: "Whoever wins two rounds wins. With the boy, it is a practice bout: both get the same padded gear.",
  },
  {
    mode: "team",
    name: "The wooden men",
    note: "Side by side against all three, with whatever is in your bags.",
  },
];

/** You are both here: who is who, and what do you play? */
export function ChoosingScreen() {
  const game = useGame();
  const { ready, friend, round } = useUi((state) => state.online);
  const { fighter, kit } = useUi((state) => state.save);
  const fetching = useUi((state) => state.fetching);
  const { online } = game;
  const picked = fetching?.fighter ?? fighter;
  const action: ScreenAction = fetching
    ? { label: fetchText(fetching), onSelect: () => {}, disabled: true }
    : ready
      ? { label: "Stop waiting", onSelect: () => online.setReady(false) }
      : { label: "I’m ready", icon: "check", onSelect: () => online.setReady(true) };
  return (
    <>
      <Roster
        label="Your fighter"
        ids={FIGHTER_IDS}
        picked={picked}
        wears={(id) => kit[id].wears}
        onPick={(id) => void game.pickFighter(id)}
      />
      <Screen
        title="Choose your fighter"
        purse={false}
        onBack={game.showTitle}
        bar={<FriendBar meanwhile="Choosing" />}
        status={ready && <Waiting>Waiting for {friendIn(friend)}</Waiting>}
        actions={[action]}
      >
        <WhatToPlay />
        {!fetching && <OutfitPicker />}
        <FighterFacts id={picked} />
        {round && (
          <p className={s.hint}>
            Your networks don’t allow a direct line, so the match goes through this site. It plays
            the same, with a little more delay.
          </p>
        )}
      </Screen>
    </>
  );
}

/** The host decides, and the guest can see it. */
function WhatToPlay() {
  const game = useGame();
  const click = useClick();
  const { host, settings, friend } = useUi((state) => state.online);
  const { online } = game;
  const picked = MODES.findIndex(({ mode }) => mode === settings.mode);
  const { note } = MODES[picked];
  const level = LEVELS[settings.level];
  if (!host) {
    const against = settings.mode === "team" ? `the wooden men, on ${level.name}` : "each other";
    return (
      <p>
        <b>You fight {against}.</b> {note} {friend?.name || "Your friend"} opened the room, and can
        change this.
      </p>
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
