import { GEAR } from "@/game/data/gear";
import { useCoarsePointer } from "../use-coarse-pointer";
import { useGame, useUi } from "../game-context";
import { itemPicture } from "../ui/pictures";

/** What he carries. Tap something to take it out, or press its number. */
export function GearSlots() {
  const game = useGame();
  const thumbs = useCoarsePointer();
  const bag = useUi((state) => state.bag);
  const hand = useUi((state) => state.hand);
  const ammo = useUi((state) => state.ammo);
  if (bag.length < 2) return null;
  return (
    <div id="slots">
      {bag.map((item, i) => {
        const gear = item === "bare" ? null : GEAR[item];
        const left = item === "bare" ? 0 : (ammo[item] ?? 0);
        return (
          <button
            key={item}
            className={item === hand ? "slot on" : "slot"}
            aria-label={gear?.name ?? "Bare hands"}
            tabIndex={-1}
            onPointerDown={(event) => {
              // keeps the keyboard with the fighter
              event.preventDefault();
              game.swapTo(item);
            }}
          >
            {item === "bare" ? <Mitt /> : <i className="shot" style={itemPicture(item)} />}
            {!thumbs && <kbd>{i + 1}</kbd>}
            {gear?.ammo && (
              <span className="pips">
                {Array.from({ length: gear.ammo }, (_, j) => (
                  <i key={j} className={j < left ? "on" : undefined} />
                ))}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

const Mitt = () => (
  <svg viewBox="0 0 24 24" aria-hidden stroke="#10235a" strokeWidth="1.5" strokeLinejoin="round">
    <path
      fill="#ee6352"
      d="M9 2.8h5.2c3.5 0 6 2.5 6 5.9v3.1c0 2.1-1 3.9-2.7 4.9H9.4C7.5 15.8 6.3 14 6.3 11.9V5.5c0-1.5 1.2-2.7 2.7-2.7z"
    />
    <path
      fill="#ee6352"
      d="M6.4 8.3c-2 .1-3.3 1.3-3.3 3 0 1.9 1.5 3.1 3.5 3.1h4.2a2.2 2.2 0 0 0 0-4.4H8.2"
    />
    <path fill="#fff4df" d="M8.6 17h9.2v3.6a.8.8 0 0 1-.8.8H9.4a.8.8 0 0 1-.8-.8z" />
  </svg>
);
