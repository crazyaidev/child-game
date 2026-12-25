import { FIGHTER_IDS, FIGHTERS, isMaster } from "@/game/data/fighters";
import { GEAR } from "@/game/data/gear";
import type { Game } from "@/game/game";
import { BAG_SIZE, creditsOf, isGear, ITEM_IDS, ITEMS, owns, type Save } from "@/game/save";
import type { ItemId, ShopTab } from "@/game/types";
import { Roster } from "../cloth/Roster";
import { useClick, useGame, useUi } from "../game-context";
import { cx } from "../ui/class-names";
import { Coin } from "../ui/Coin";
import { Face, GearPicture } from "../ui/pictures";
import { moveWithArrows } from "./keys";
import { Screen, type ScreenAction } from "./Screen";
import { fetchText } from "./SelectScreen";
import s from "./ShopScreen.module.css";

const TABS: Record<ShopTab, string> = { gear: "Gear", outfits: "Clothes" };
const RATINGS = ["Power", "Reach", "Speed"];
const MOST = 5;

/** Gear and clothes for the fighter who stands next to it, and shows them. */
export function ShopScreen({ tab, picked }: { tab: ShopTab; picked: ItemId }) {
  const game = useGame();
  const click = useClick();
  const save = useUi((state) => state.save);
  const fetching = useUi((state) => state.fetching);
  const { fighter, kit } = save;
  return (
    <>
      <Roster
        label="Who is shopping"
        ids={FIGHTER_IDS}
        picked={fetching?.fighter ?? fighter}
        wears={(id) => kit[id].wears}
        onPick={(id) => void game.pickFighter(id)}
      />
      <Screen
        title="Shop"
        onBack={() => game.shop.leave()}
        page={fighter + tab}
        actions={
          fetching
            ? [{ label: fetchText(fetching), onSelect: () => {}, disabled: true }]
            : dealsFor(game, save, picked)
        }
        bar={
          isMaster(fighter) ? undefined : (
            <div className={s.tabs} role="tablist">
              {(Object.keys(TABS) as ShopTab[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={id === tab}
                  className={cx(s.tab, id === tab && s.open)}
                  onClick={click(() => game.shop.openTab(id))}
                >
                  {TABS[id]}
                </button>
              ))}
            </div>
          )
        }
      >
        <Shelf tab={tab} picked={picked} save={save} />
        <Details id={picked} />
        {isMaster(fighter) && (
          <p className={s.note}>
            {FIGHTERS[fighter].short} fights with bare hands, so there are only clothes here. The
            boy and the challenger also find gear.
          </p>
        )}
      </Screen>
    </>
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
      className={s.shelf}
      onKeyDown={(event) => {
        const columns = getComputedStyle(event.currentTarget).gridTemplateColumns.split(" ");
        moveWithArrows(event, columns.length);
      }}
    >
      {items.map((id) => (
        <Item
          key={id}
          id={id}
          save={save}
          pressed={id === picked}
          onClick={(byKeyboard, item) => {
            click(() => game.shop.pick(id))();
            // chosen with the keyboard: straight on to what can be done with it
            if (byKeyboard)
              item.closest("section")?.querySelector<HTMLElement>("footer button")?.focus();
          }}
        />
      ))}
    </div>
  );
}

function Item({
  id,
  save,
  pressed,
  onClick,
}: {
  id: ItemId;
  save: Save;
  pressed: boolean;
  onClick: (byKeyboard: boolean, item: HTMLElement) => void;
}) {
  const { name, price } = ITEMS[id];
  const owned = owns(save, id);
  const inUse = isInUse(save, id);
  const tooDear = !owned && price > creditsOf(save);
  const state = !owned ? null : !inUse ? "Yours" : isGear(id) ? "In the bag" : "On";
  return (
    <button
      type="button"
      className={cx(s.item, pressed && s.picked)}
      aria-pressed={pressed}
      aria-label={`${name}, ${state ?? `${price} credits`}`}
      onClick={(event) => onClick(event.detail === 0, event.currentTarget)}
    >
      <span className={s.window}>{isGear(id) ? <GearPicture id={id} /> : <Face of={id} />}</span>
      <b>{name}</b>
      <span className={cx(s.price, tooDear && s.dear, inUse && s.used)}>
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
    <div className={s.details}>
      <h3>{name}</h3>
      <p>{about}</p>
      {isGear(id) && (
        <dl>
          {RATINGS.map((rating, i) => {
            const points = GEAR[id].ratings[i];
            return (
              <div key={rating}>
                <dt>{rating}</dt>
                <dd role="img" aria-label={`${points} out of ${MOST}`}>
                  {Array.from({ length: MOST }, (_, j) => (
                    <i key={j} className={cx(j < points && s.full)} />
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
            label: isGear(id) ? `Buy for ${price}` : `Buy and put on for ${price}`,
            onSelect: () => shop.buy(id),
          };
    return [buy, ...tryOut, done];
  }
  if (!isGear(id)) {
    if (isInUse(save, id)) return [done];
    return [{ label: "Put it on", onSelect: () => shop.wear(id) }, done];
  }
  const carry = { onSelect: () => shop.carry(id) };
  if (isInUse(save, id)) return [done, { label: "Leave it here", ...carry }, ...tryOut];
  const full = carries.length >= BAG_SIZE;
  const last = carries[carries.length - 1];
  const label = full ? `Take it, leave the ${GEAR[last].name.toLowerCase()}` : "Take it along";
  return [{ label, ...carry }, ...tryOut, done];
}
