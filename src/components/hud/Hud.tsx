import { useCoarsePointer } from "../use-coarse-pointer";
import { useGame, useUi } from "../game-context";
import { portrait } from "../ui/pictures";
import { Purse } from "../ui/Purse";
import { FoePortrait } from "./FoePortrait";
import { GearSlots } from "./GearSlots";
import { KeyGuide } from "./KeyGuide";
import { TouchControls } from "./TouchControls";

/** Everything round the edges while a round or practice is on. */
export function Hud() {
  const inRound = useUi((state) => state.inRound);
  const menuOpen = useUi((state) => state.menu !== null);
  const thumbs = useCoarsePointer();
  if (!inRound) return null;
  return (
    <>
      <div id="hud">
        <PlayerSide thumbs={thumbs} />
        <Middle />
        <FoeSide />
      </div>
      {!thumbs && <KeyGuide />}
      {thumbs && !menuOpen && <TouchControls />}
    </>
  );
}

function PlayerSide({ thumbs }: { thumbs: boolean }) {
  const hp = useUi((state) => state.hp);
  const honey = useUi((state) => state.honey);
  const mood = useUi((state) => state.mood);
  const wears = useUi(({ save }) => save.kit[save.fighter].wears);
  return (
    <div id="you" className={honey >= 100 ? "side you full" : "side you"}>
      <span id="me" className="pic" style={portrait(wears, mood)} />
      <div>
        <b>You</b>
        <HealthBar share={hp / 100} low={hp < 30} />
        <div className="gauge">
          <div className="honey">
            <u style={{ transform: `scaleX(${honey / 100})` }} />
          </div>
          <div id="ready">Super ready{!thumbs && <span>, press Space</span>}</div>
        </div>
        {!thumbs && <GearSlots />}
      </div>
    </div>
  );
}

function FoeSide() {
  const name = useUi((state) => state.foeName);
  const share = useUi((state) => state.foeHp);
  return (
    <div className="side foe">
      <FoePortrait />
      <div>
        <b id="foe">{name}</b>
        <HealthBar share={share} />
      </div>
    </div>
  );
}

/** The pale bar behind it follows a little later, so you see what a hit took. */
function HealthBar({ share, low = false }: { share: number; low?: boolean }) {
  const style = { transform: `scaleX(${share})` };
  return (
    <div className="hp">
      <i style={style} />
      <u className={low ? "low" : undefined} style={style} />
    </div>
  );
}

function Middle() {
  const game = useGame();
  const label = useUi((state) => state.roundLabel);
  const soundOn = useUi((state) => state.soundOn);
  return (
    <div id="mid">
      <span id="round">{label}</span>
      <div>
        <button
          id="pause"
          aria-label="Pause"
          onClick={(event) => {
            // or Space, the super move, would press it again
            event.currentTarget.blur();
            game.pause(!game.paused);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
          </svg>
        </button>
        <button
          id="mute"
          aria-label="Sound"
          aria-pressed={soundOn}
          onClick={(event) => {
            event.currentTarget.blur();
            game.toggleSound();
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M3 9v6h4l5 5V4L7 9H3z" />
            <path
              d="M15 8.5v7a4 4 0 0 0 0-7zM15 3.5v2.2a7 7 0 0 1 0 12.6v2.2a9 9 0 0 0 0-17z"
              opacity={soundOn ? 1 : 0.15}
            />
          </svg>
        </button>
      </div>
      <Purse />
    </div>
  );
}
