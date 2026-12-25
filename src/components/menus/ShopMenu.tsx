import { useRef } from "react";
import { FIGHTERS } from "@/game/data/fighters";
import { GEAR } from "@/game/data/gear";
import type { Game } from "@/game/game";
import { BAG_SIZE, creditsOf, isGear, ITEM_IDS, ITEMS, owns, type Save } from "@/game/save";
import type { ItemId, ShopTab } from "@/game/types";
import { useClick, useGame, useUi } from "../game-context";
import { Coin } from "../ui/Coin";
import { itemPicture } from "../ui/pictures";
import { moveWithArrows } from "./arrow-keys";
import { focusFirst, Menu, type MenuAction } from "./Menu";

const TABS: readonly ShopTab[] = ["gear", "outfits"];
const RATINGS = ["Power", "Reach", "Speed"];
const MOST_STARS = 5;

export function ShopMenu({ tab, picked }: { tab: ShopTab; picked: ItemId }) {
  const game = useGame();
  const click = useClick();
  const save = useUi((state) => state.save);
  const actions = useRef<HTMLDivElement>(null);
  const { shopName, tabs } = FIGHTERS[save.fighter];
  return (
    <Menu
      kind="shop"
      title={shopName}
      text="Win fights to earn credits. Nothing here costs real money."
      page={tab}
      actions={dealsFor(game, save, picked)}
      actionsRef={actions}
    >
      <div className="tabs" role="tablist">
        {TABS.map((id) => (
          <button
            key={id}
            role="tab"
            aria-selected={id === tab}
            onClick={click(() => game.shop.openTab(id))}
          >
            {tabs[id]}
          </button>
        ))}
      </div>
      <Shelf
        tab={tab}
        picked={picked}
        // chosen with the keyboard: straight on to what can be done with it
        onKeyboardPick={() => focusFirst(actions.current)}
      />
      <Details id={picked} />
    </Menu>
  );
}

function Shelf({
  tab,
  picked,
  onKeyboardPick,
}: {
  tab: ShopTab;
  picked: ItemId;
  onKeyboardPick: () => void;
}) {
  const game = useGame();
  const click = useClick();
  const save = useUi((state) => state.save);
  const items = ITEM_IDS.filter(
    (id) => isGear(id) === (tab === "gear") && ITEMS[id].owner === save.fighter,
  );
  return (
    <div
      className={tab === "outfits" ? "shelf wear" : "shelf"}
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
          onClick={(byKeyboard) => {
            click(() => game.shop.pick(id))();
            if (byKeyboard) onKeyboardPick();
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
  onClick: (byKeyboard: boolean) => void;
}) {
  const { name, price } = ITEMS[id];
  const owned = owns(save, id);
  const inUse = isInUse(save, id);
  const tooDear = !owned && price > creditsOf(save);
  const state = !owned ? null : !inUse ? "Yours" : isGear(id) ? "Carrying" : "Wearing";
  return (
    <button
      className={inUse ? "card on" : "card"}
      aria-pressed={pressed}
      aria-label={`${name}, ${state ?? `${price} credits`}`}
      onClick={(event) => onClick(event.detail === 0)}
    >
      <i className="shot" style={itemPicture(id)} />
      <b>{name}</b>
      <span className={tooDear ? "tag far" : "tag"}>
        {state ?? (
          <>
            <Coin />
            {price}
          </>
        )}
      </span>
    </button>
  );
}

/** What the picked thing is like. */
function Details({ id }: { id: ItemId }) {
  const { name, about } = ITEMS[id];
  return (
    <div className="info">
      <h3>{name}</h3>
      <p>{about}</p>
      {isGear(id) && (
        <dl className="bars">
          {RATINGS.map((rating, i) => {
            const stars = GEAR[id].ratings[i];
            return [
              <dt key={rating}>{rating}</dt>,
              <dd key={`${rating} value`} aria-label={`${stars} out of ${MOST_STARS}`}>
                {Array.from({ length: MOST_STARS }, (_, j) => (
                  <i key={j} className={j < stars ? "on" : undefined} />
                ))}
              </dd>,
            ];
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
function dealsFor(game: Game, save: Save, id: ItemId): MenuAction[] {
  const { shop } = game;
  const { price } = ITEMS[id];
  const { carries } = save.kit[save.fighter];
  const done: MenuAction = { label: "Done", onSelect: () => shop.leave() };
  const tryOut: MenuAction[] = isGear(id)
    ? [{ label: "Try it out", onSelect: () => game.train(id) }]
    : [];

  if (!owns(save, id)) {
    const missing = price - creditsOf(save);
    const buy: MenuAction =
      missing > 0
        ? {
            label: `${missing} more credits needed`,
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
