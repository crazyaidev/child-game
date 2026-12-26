import type { CSSProperties, ReactNode } from "react";
import { ROUNDS_TO_WIN } from "@/game/sim/match";
import type { SideState } from "@/game/ui-state";
import cloth from "../cloth/cloth.module.css";
import { useGame, useUi } from "../game-context";
import { IconButton } from "../ui/Button";
import { cx } from "../ui/class-names";
import { Face } from "../ui/pictures";
import { SoundButton } from "../ui/SoundButton";
import { useCoarsePointer } from "../use-coarse-pointer";
import { Callouts } from "./Callouts";
import { GearSlots } from "./GearSlots";
import { HeldNotice } from "./HeldNotice";
import s from "./Hud.module.css";
import { KeyGuide } from "./KeyGuide";
import { TouchControls } from "./TouchControls";

/** Everything round the edges while a round or training is on. */
export function Hud() {
  const showing = useUi((state) => state.inRound && state.menu === null);
  const trance = useUi((state) => state.trance);
  const thumbs = useCoarsePointer();
  if (!showing) return null;
  // then there is nothing to do but to watch, and only health matters
  const aside = trance && s.aside;
  return (
    <>
      <div className={cx(s.top, trance && s.quiet)}>
        <You />
        <Middle />
        <Foe />
      </div>
      <Callouts />
      <HeldNotice />
      {thumbs ? (
        <div className={cx(s.rest, aside)}>
          <TouchControls />
        </div>
      ) : (
        <div className={cx(s.bottom, s.rest, aside)}>
          <div>
            <GearSlots />
            <YourPower hint="Super ready, press Space" />
          </div>
          <KeyGuide />
          <TheirPower />
        </div>
      )}
      {thumbs && (
        <div className={cx(s.thin, s.rest, aside)}>
          <YourPower hint="" />
          <TheirPower />
        </div>
      )}
    </>
  );
}

function You() {
  const you = useUi((state) => state.you);
  const partner = useUi((state) => state.partner);
  return (
    <div>
      <Side {...you} />
      {partner && (
        <Side {...partner} partner>
          {partner.backIn > 0 && <span>Back in {partner.backIn} s</span>}
        </Side>
      )}
    </div>
  );
}

function Foe() {
  const foe = useUi((state) => state.foe);
  return <Side {...foe} right />;
}

/** Somebody's health, on a strip of his own cloth. It runs out from the edge of the screen towards the middle. */
function Side({
  name,
  short,
  hp,
  looks,
  dye,
  wins,
  right,
  partner,
  children,
}: SideState & { right?: boolean; partner?: boolean; children?: ReactNode }) {
  const left = { transform: `scaleX(${hp})` };
  return (
    <div
      className={cx(s.side, right && s.right, partner && s.partner)}
      style={{ "--dye": dye } as CSSProperties}
    >
      <div className={cx(cloth.cloth, s.face)}>{looks && <Face of={looks} />}</div>
      <div className={s.info}>
        <div className={s.hp}>
          {/* the pale strip follows a little later, so you see what a hit took */}
          <i className={s.lost} style={left} />
          <i className={cx(s.left, hp < 0.3 && s.low)} style={left} />
        </div>
        <div className={s.under}>
          <b>
            <span>{name}</span>
            <span aria-hidden>{short}</span>
          </b>
          {children}
          {!partner && <Wins won={wins} />}
        </div>
      </div>
    </div>
  );
}

/** Rounds won, as red stamps. */
function Wins({ won }: { won: number }) {
  const versus = useUi((state) => state.mode === "versus");
  if (!versus) return null;
  return (
    <span className={s.wins} role="img" aria-label={`${won} rounds won`}>
      {Array.from({ length: ROUNDS_TO_WIN }, (_, i) =>
        i < won ? (
          <span key={i} className={cx(cloth.seal, s.won)}>
            勝
          </span>
        ) : (
          <i key={i} />
        ),
      )}
    </span>
  );
}

function YourPower({ hint }: { hint: string }) {
  const amount = useUi((state) => state.you.power ?? 0);
  return <Power amount={amount} hint={hint} />;
}

function TheirPower() {
  const amount = useUi((state) => state.foe.power);
  return amount !== null && <Power amount={amount} hint="" right />;
}

/** Fills with every hit, given or guarded. A full one is a super move. */
function Power({ amount, hint, right }: { amount: number; hint: string; right?: boolean }) {
  const full = amount >= 100;
  return (
    <div className={cx(s.power, right && s.mirrored, full && s.full)}>
      {full && hint && <b>{hint}</b>}
      <div>
        <i style={{ transform: `scaleX(${amount / 100})` }} />
      </div>
    </div>
  );
}

function Middle() {
  const game = useGame();
  const label = useUi((state) => state.roundLabel);
  const clock = useUi((state) => (state.mode === "versus" ? state.clock : null));
  return (
    <div className={s.middle}>
      <div className={s.tag}>
        {clock !== null && <b className={cx(clock <= 10 && s.hurry)}>{clock}</b>}
        <span>{label}</span>
      </div>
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
        <SoundButton />
      </div>
    </div>
  );
}
