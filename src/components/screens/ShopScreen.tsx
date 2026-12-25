import { FIGHTERS } from "@/game/data/fighters";
import { GEAR } from "@/game/data/gear";
import type { Game } from "@/game/game";
import { BAG_SIZE, creditsOf, isGear, ITEM_IDS, ITEMS, owns, type Save } from "@/game/save";
import type { ItemId, ShopTab } from "@/game/types";
import { useClick, useGame, useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { Coin } from "../ui/Coin";
import { Icon } from "../ui/Icon";
import { ItemPicture } from "../ui/pictures";
import { moveWithArrows } from "./keys";
import { Screen, type ScreenAction } from "./Screen";
import s from "./ShopScreen.module.css";

const TABS: readonly ShopTab[] = ["gear", "outfits"];
const RATINGS = ["Power", "Reach", "Speed"];
const MOST_STARS = 5;

export function ShopScreen({ tab, picked }: { tab: ShopTab; picked: ItemId }) {
  const game = useGame();
  const click = useClick();
  const save = useUi((state) => state.save);
  const { shopName, tabs } = FIGHTERS[save.fighter];
  return (
    <Screen
      size="wide"
      title={shopName}
      onBack={() => game.shop.leave()}
      page={tab}
      actions={dealsFor(game, save, picked)}
      bar={
        <div className={s.tabs} role="tablist">
          {TABS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={id === tab}
              className={cx(s.tab, id === tab && s.open)}
              onClick={click(() => game.shop.openTab(id))}
            >
              {tabs[id]}
            </button>
          ))}
        </div>
      }
    >
      <Shelf tab={tab} picked={picked} save={save} />
      <Details id={picked} />
    </Screen>
  );
}

function Shelf({ tab, picked, save }: { tab: ShopTab; picked: ItemId; save: Save }) {
  const game = useGame();
  const click = useClick();
  const items = ITEM_IDS.filter(
    (id) => isGear(id) === (tab === "gear") && ITEMS[id].owner === save.fighter,
  );
  return (
    <div
      className={cx(s.shelf, tab === "outfits" && s.outfits)}
      onKeyDown={(event) => {
        const columns = getComputedStyle(event.currentTarget).gridTemplateColumns.split(" ");
        moveWithArrows(event, columns.length);
      }}
    >
      {items.map((id) => (
        <Card
          key={id}
          id={id}
          save={save}
          pressed={id === picked}
          onClick={(byKeyboard, card) => {
            click(() => game.shop.pick(id))();
            // chosen with the keyboard: straight on to what can be done with it
            if (byKeyboard)
              card.closest("section")?.querySelector<HTMLElement>("footer button")?.focus();
          }}
        />
      ))}
    </div>
  );
}

function Card({
  id,
  save,
  pressed,
  onClick,
}: {
  id: ItemId;
  save: Save;
  pressed: boolean;
  onClick: (byKeyboard: boolean, card: HTMLElement) => void;
}) {
  const { name, price } = ITEMS[id];
  const owned = owns(save, id);
  const inUse = isInUse(save, id);
  const tooDear = !owned && price > creditsOf(save);
  const state = !owned ? null : !inUse ? "Yours" : isGear(id) ? "Carrying" : "Wearing";
  return (
    <button
      type="button"
      className={cx(s.card, pressed && s.picked)}
      aria-pressed={pressed}
      aria-label={`${name}, ${state ?? `${price} credits`}`}
      onClick={(event) => onClick(event.detail === 0, event.currentTarget)}
    >
      <span className={s.window}>
        <ItemPicture id={id} className={s.picture} />
        <span className={cx(s.tag, tooDear && s.dear, inUse && s.used)}>
          {inUse && <Icon name="check" size={18} />}
          {owned && !inUse && state}
          {!owned && (
            <>
              <Coin />
              {price}
            </>
          )}
        </span>
      </span>
      <b>{name}</b>
    </button>
  );
}

/** What the picked thing is like. */
function Details({ id }: { id: ItemId }) {
  const { name, about } = ITEMS[id];
  return (
    <div className={s.details}>
      <h3>{name}</h3>
      <p>{about}</p>
      {isGear(id) && (
        <dl>
          {RATINGS.map((rating, i) => {
            const stars = GEAR[id].ratings[i];
            return (
              <div key={rating}>
                <dt>{rating}</dt>
                <dd aria-label={`${stars} out of ${MOST_STARS}`}>
                  {Array.from({ length: MOST_STARS }, (_, j) => (
                    <i key={j} className={j < stars ? s.lit : undefined} />
                  ))}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </div>
  );
}

function isInUse(save: Save, id: ItemId) {
  const { carries, wears } = save.kit[save.fighter];
  return isGear(id) ? carries.includes(id) : wears === id;
}

/** What he can do with the picked thing, the obvious first. */
function dealsFor(game: Game, save: Save, id: ItemId): ScreenAction[] {
  const { shop } = game;
  const { price } = ITEMS[id];
  const { carries } = save.kit[save.fighter];
  const done: ScreenAction = { label: "Done", onSelect: () => shop.leave() };
  const tryOut: ScreenAction[] = isGear(id)
    ? [{ label: "Try it out", onSelect: () => game.train(id) }]
    : [];

  if (!owns(save, id)) {
    const missing = price - creditsOf(save);
    const buy: ScreenAction =
      missing > 0
        ? {
            label: `${missing} more credits needed`,
            icon: "lock",
            onSelect: () => game.sound.play("deny"),
            disabled: true,
          }
        : {
            label: isGear(id) ? `Buy for ${price}` : `Buy and wear for ${price}`,
            onSelect: () => shop.buy(id),
          };
    return [buy, ...tryOut, done];
  }
  if (!isGear(id)) {
    if (isInUse(save, id)) return [done];
    return [{ label: "Wear it", onSelect: () => shop.wear(id) }, done];
  }
  const carry = { onSelect: () => shop.carry(id) };
  if (isInUse(save, id)) return [done, { label: "Put it back", ...carry }, ...tryOut];
  const full = carries.length >= BAG_SIZE;
  const last = carries[carries.length - 1];
  const label = full ? `Carry it, leave the ${GEAR[last].name.toLowerCase()}` : "Carry it";
  return [{ label, ...carry }, ...tryOut, done];
}
