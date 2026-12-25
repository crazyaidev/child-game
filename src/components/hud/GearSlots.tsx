import { GEAR } from "@/game/data/gear";
import { useGame, useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { Icon } from "../ui/Icon";
import { ItemPicture } from "../ui/pictures";
import { useCoarsePointer } from "../use-coarse-pointer";
import s from "./GearSlots.module.css";

/** What he carries. Tap something to take it out, or press its number. */
export function GearSlots() {
  const game = useGame();
  const thumbs = useCoarsePointer();
  const bag = useUi((state) => state.bag);
  const hand = useUi((state) => state.hand);
  const ammo = useUi((state) => state.ammo);
  if (bag.length < 2) return null;
  return (
    <div className={s.slots}>
      {bag.map((item, i) => {
        const gear = item === "bare" ? null : GEAR[item];
        const left = item === "bare" ? 0 : (ammo[item] ?? 0);
        return (
          <button
            key={item}
            type="button"
            className={cx(s.slot, item === hand && s.on)}
            aria-label={gear?.name ?? "Bare hands"}
            tabIndex={-1}
            onPointerDown={(event) => {
              // keeps the keyboard with the fighter
              event.preventDefault();
              game.swapTo(item);
            }}
          >
            {item === "bare" ? <Icon name="fist" size="62%" /> : <ItemPicture id={item} />}
            {!thumbs && <kbd>{i + 1}</kbd>}
            {gear?.ammo && (
              <span className={s.pips}>
                {Array.from({ length: gear.ammo }, (_, j) => (
                  <i key={j} className={cx(j < left && s.full)} />
                ))}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
