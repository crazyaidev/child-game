import type { ReactNode } from "react";
import { ROUNDS_TO_WIN } from "@/game/sim/match";
import type { SideState } from "@/game/ui-state";
import { useGame, useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { IconButton } from "../ui/Button";
import { Face } from "../ui/pictures";
import { SoundButton } from "../ui/SoundButton";
import { useCoarsePointer } from "../use-coarse-pointer";
import { Callouts } from "./Callouts";
import { FoeFace } from "./FoeFace";
import { GearSlots } from "./GearSlots";
import { HeldNotice } from "./HeldNotice";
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
        <div>
          <You thumbs={thumbs} />
          <Partner />
        </div>
        <Middle />
        <Foe />
      </div>
      <Callouts />
      <HeldNotice />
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
  const you = useUi((state) => state.you);
  return (
    <Plate {...you} side="left">
      <Honey amount={you.honey ?? 0} hint={thumbs ? "Super ready" : "Super ready, press Space"} />
      <Wins won={you.wins} />
    </Plate>
  );
}

function Foe() {
  const foe = useUi((state) => state.foe);
  return (
    <Plate {...foe} side="right">
      {foe.honey !== null && <Honey amount={foe.honey} hint="Super ready" />}
      <Wins won={foe.wins} />
    </Plate>
  );
}

/** A friend who fights next to you, on a smaller plate under yours. */
function Partner() {
  const partner = useUi((state) => state.partner);
  if (!partner) return null;
  return (
    <Plate {...partner} side="partner">
      {partner.backIn > 0 && <span className={s.back}>Back in {partner.backIn} s</span>}
    </Plate>
  );
}

/** A face on a foam tile, whose knob plugs into the health bar. */
function Plate({
  side,
  name,
  hp,
  outfit,
  mood,
  children,
}: SideState & { side: "left" | "right" | "partner"; children?: ReactNode }) {
  const style = { transform: `scaleX(${hp})` };
  return (
    <div className={cx(s.plate, side === "right" && s.mirrored, side === "partner" && s.partner)}>
      <div className={s.tile}>{outfit ? <Face outfit={outfit} mood={mood} /> : <FoeFace />}</div>
      <div className={s.info}>
        <b className={s.name}>{name}</b>
        <div className={s.hp}>
          <div>
            {/* the pale bar follows a little later, so you see what a hit took */}
            <i className={s.lost} style={style} />
            <i className={cx(s.fill, hp < 0.3 && s.low)} style={style} />
          </div>
        </div>
        <div className={s.below}>{children}</div>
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

/** Rounds won against a friend, as pieces that are plugged in one after the other. */
function Wins({ won }: { won: number }) {
  const versus = useUi((state) => state.mode === "versus");
  if (!versus) return null;
  return (
    <span className={s.wins} role="img" aria-label={`${won} rounds won`}>
      {Array.from({ length: ROUNDS_TO_WIN }, (_, i) => (
        <i key={i} className={cx(i < won && s.won)} />
      ))}
    </span>
  );
}

function Middle() {
  const game = useGame();
  const label = useUi((state) => state.roundLabel);
  const clock = useUi((state) => (state.mode === "versus" ? state.clock : null));
  return (
    <div className={s.middle}>
      {clock !== null && <b className={cx(s.clock, clock <= 10 && s.hurry)}>{clock}</b>}
      <span className={cx(s.round, clock !== null && s.minor)}>{label}</span>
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
