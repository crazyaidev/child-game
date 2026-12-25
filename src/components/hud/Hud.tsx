import type { ReactNode } from "react";
import { useGame, useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { IconButton } from "../ui/Button";
import { Face } from "../ui/pictures";
import { SoundButton } from "../ui/SoundButton";
import { useCoarsePointer } from "../use-coarse-pointer";
import { Callouts } from "./Callouts";
import { FoeFace } from "./FoeFace";
import { GearSlots } from "./GearSlots";
import s from "./Hud.module.css";
import { KeyGuide } from "./KeyGuide";
import { TouchControls } from "./TouchControls";

/** Everything round the edges while a round or practice is on. */
export function Hud() {
  const showing = useUi((state) => state.inRound && state.menu === null);
  const thumbs = useCoarsePointer();
  if (!showing) return null;
  return (
    <>
      <div className={s.hud}>
        <You thumbs={thumbs} />
        <Middle />
        <Foe />
      </div>
      <Callouts />
      {thumbs ? (
        <TouchControls />
      ) : (
        <>
          <GearSlots />
          <KeyGuide />
        </>
      )}
    </>
  );
}

function You({ thumbs }: { thumbs: boolean }) {
  const { name, hp, honey, outfit, mood } = useUi((state) => state.you);
  return (
    <Plate side="left" name={name} hp={hp} picture={outfit && <Face outfit={outfit} mood={mood} />}>
      <Honey amount={honey ?? 0} hint={thumbs ? "Super ready" : "Super ready, press Space"} />
    </Plate>
  );
}

function Foe() {
  const { name, hp } = useUi((state) => state.foe);
  return <Plate side="right" name={name} hp={hp} picture={<FoeFace />} />;
}

/** A face on a foam tile, whose knob plugs into the health bar. */
function Plate({
  side,
  name,
  hp,
  picture,
  children,
}: {
  side: "left" | "right";
  name: string;
  /** From 0 to 1. */
  hp: number;
  picture: ReactNode;
  children?: ReactNode;
}) {
  const style = { transform: `scaleX(${hp})` };
  return (
    <div className={cx(s.plate, side === "right" && s.mirrored)}>
      <div className={s.tile}>{picture}</div>
      <div className={s.info}>
        <b className={s.name}>{name}</b>
        <div className={s.hp}>
          <div>
            {/* the pale bar follows a little later, so you see what a hit took */}
            <i className={s.lost} style={style} />
            <i className={cx(s.fill, hp < 0.3 && s.low)} style={style} />
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Fills with every hit. A full one is a super move. */
function Honey({ amount, hint }: { amount: number; hint: string }) {
  const full = amount >= 100;
  return (
    <div className={cx(s.honey, full && s.full)}>
      <div>
        <i style={{ transform: `scaleX(${amount / 100})` }} />
      </div>
      {full && <span>{hint}</span>}
    </div>
  );
}

function Middle() {
  const game = useGame();
  const label = useUi((state) => state.roundLabel);
  return (
    <div className={s.middle}>
      <span className={s.round}>{label}</span>
      <div className={s.buttons}>
        <IconButton
          icon="pause"
          label="Pause"
          onClick={(event) => {
            // or Space, the super move, would press it again
            event.currentTarget.blur();
            game.pause();
          }}
        />
        <SoundButton className={s.sound} />
      </div>
    </div>
  );
}
