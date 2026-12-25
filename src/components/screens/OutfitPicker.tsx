import { OUTFIT_IDS, OUTFITS } from "@/game/data/outfits";
import { owns, withKit } from "@/game/save";
import { useClick, useGame, useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { Face } from "../ui/pictures";
import { moveWithArrows } from "./keys";
import s from "./OutfitPicker.module.css";

/** What he puts on, out of everything he owns. It only shows once there is a choice. */
export function OutfitPicker() {
  const game = useGame();
  const click = useClick();
  const save = useUi((state) => state.save);
  const { wears } = save.kit[save.fighter];
  const owned = OUTFIT_IDS.filter((id) => OUTFITS[id].owner === save.fighter && owns(save, id));
  if (owned.length < 2) return null;
  return (
    <div>
      <h3 className={s.heading} id="outfit">
        Outfit <span>{OUTFITS[wears].name}</span>
      </h3>
      <div
        className={s.outfits}
        role="radiogroup"
        aria-labelledby="outfit"
        onKeyDown={(event) => moveWithArrows(event, 1, (button) => button.click())}
      >
        {owned.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={id === wears}
            aria-label={OUTFITS[id].name}
            tabIndex={id === wears ? 0 : -1}
            className={cx(s.outfit, id === wears && s.on)}
            onClick={click(() => {
              game.keep(withKit(save, save.fighter, { wears: id }));
              game.dress(id);
            })}
          >
            <Face outfit={id} />
          </button>
        ))}
      </div>
    </div>
  );
}
