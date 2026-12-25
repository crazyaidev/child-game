import { FIGHTERS, MASTER_IDS } from "@/game/data/fighters";
import { LEVELS } from "@/game/data/levels";
import { LAST_MASTER, receives, sealsOf, wageFor } from "@/game/ladder";
import type { MasterId } from "@/game/types";
import cloth from "../cloth/cloth.module.css";
import { Roster } from "../cloth/Roster";
import { Scroll } from "../cloth/Scroll";
import { Seal } from "../cloth/Seal";
import { useClick, useGame, useUi } from "../game-context";
import { Button, IconButton } from "../ui/Button";
import { cx } from "../ui/class-names";
import { Coin } from "../ui/Coin";
import { Icon } from "../ui/Icon";
import { Purse } from "../ui/Purse";
import { DifficultyPicker } from "./DifficultyPicker";
import { useEnter } from "./keys";
import s from "./LadderScreen.module.css";
import { fetchText } from "./SelectScreen";

/** The eight masters, with the seals you have. The one you look at stands opposite you. */
export function LadderScreen({ picked }: { picked: MasterId }) {
  const game = useGame();
  const click = useClick();
  const save = useUi((state) => state.save);
  const fetching = useUi((state) => state.fetching);
  const { name, style, specialty, tip } = FIGHTERS[picked];
  const seals = sealsOf(save).length;
  const locked = !receives(save, picked);
  const challenge = () => {
    if (locked || fetching) game.sound.play("deny");
    else click(() => void game.challenge(picked))();
  };
  useEnter(challenge);
  return (
    <>
      <header className={s.top}>
        <i className={cx(cloth.stroke, s.stroke)} aria-hidden />
        <IconButton icon="back" label="Back" onClick={click(() => game.chooseFor("masters"))} />
        <div>
          <h2>The eight masters</h2>
          <p>{seals === MASTER_IDS.length ? "All eight seals are yours" : `${seals} of 8 seals`}</p>
        </div>
      </header>
      <div className={s.purse}>
        <Purse />
      </div>
      <Roster
        wide
        label="Master"
        ids={MASTER_IDS}
        picked={picked}
        wears={(id) => id}
        onPick={(id) => void game.pickMaster(id)}
        mark={(id) => {
          if (id in save.seals) return { picture: <Seal of={id} />, says: "beaten" };
          if (!receives(save, id)) return { picture: <Lock />, says: "not yet" };
          return null;
        }}
      />
      <Scroll label={name} size="low">
        <div className={s.low}>
          <div>
            <h3>{name}</h3>
            <p className={s.specialty}>
              {style}. {specialty}
            </p>
            <p className={s.tip}>
              {locked
                ? `${FIGHTERS[LAST_MASTER].short} only fights those who carry the seals of the other seven.`
                : tip}
            </p>
          </div>
          <DifficultyPicker />
          <div className={s.go}>
            <Button look="main" aria-disabled={locked || !!fetching} onClick={challenge}>
              {locked
                ? `${MASTER_IDS.length - 1 - seals} seals missing`
                : fetching
                  ? fetchText(fetching)
                  : `Challenge ${name}`}
            </Button>
            <p>
              A win pays <Coin /> {Math.round(wageFor(picked) * LEVELS[save.level].pay)}
              {!(picked in save.seals) && ", and his seal 50 more".replace("his", hisOrHer(picked))}
            </p>
          </div>
        </div>
      </Scroll>
    </>
  );
}

const Lock = () => (
  <span className={s.lock}>
    <Icon name="lock" size="1.2em" />
  </span>
);

export const hisOrHer = (id: MasterId) => (id === "yim" || id === "fang" ? "her" : "his");
