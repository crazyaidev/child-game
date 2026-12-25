import { FIGHTER_IDS, FIGHTERS, isMaster } from "./data/fighters";
import { fullAmmo } from "./data/gear";
import type { Game } from "./game";
import { ease, lerp, PI } from "./math";
import { BAG_SIZE, creditsOf, isGear, ITEMS, owns, withKit } from "./save";
import type { FighterId, GearId, ItemId, OutfitId, ShopTab } from "./types";
import type { Menu } from "./ui-state";

/** The shop, with the fighter as a model for everything in it. */
export class Shop {
  tab: ShopTab = "gear";
  private readonly picks = Object.fromEntries(
    FIGHTER_IDS.map((id) => {
      const { gear, ownClothes } = FIGHTERS[id];
      return [id, { gear, outfits: isMaster(id) ? `${id}2` : ownClothes }];
    }),
  ) as Record<FighterId, { gear?: GearId; outfits: OutfitId }>;
  /** The result menu to go back to, or the eight masters. Without either, the way out leads to the start menu. */
  private cameFrom: { menu: Menu; round: number; won: boolean } | "masters" | null = null;
  /** Steps until he shows how the gear works. */
  private showAfter = 0;
  /** What is left of his turn to show an outfit, from 1 to 0. */
  private turn = 0;

  constructor(private readonly game: Game) {}

  /** The masters only look at clothes. */
  private get picked(): ItemId {
    const { gear, outfits } = this.picks[this.game.fighterId];
    return (this.tab === "gear" && gear) || outfits;
  }

  open() {
    const { game } = this;
    const { match } = game;
    const { menu } = game.ui.get();
    if (menu && ["won", "champion", "lost"].includes(menu.kind)) {
      this.cameFrom = { menu, round: match.round, won: menu.kind !== "lost" };
    } else if (menu?.kind === "duel") {
      this.cameFrom = "masters";
    }
    if (match.mode !== "solo") game.enterAlone();
    this.sell();
  }

  private sell() {
    const { game } = this;
    game.standAlone();
    game.match.setPhase("shop");
    this.show(this.picked);
  }

  leave() {
    const { game, cameFrom } = this;
    this.cameFrom = null;
    this.stopShowing();
    game.wearOwnClothes();
    if (cameFrom === "masters") {
      game.openLadder();
      return;
    }
    if (!cameFrom) {
      game.showTitle();
      return;
    }
    game.setUpRound(cameFrom.round);
    const { match, player } = game;
    const robot = match.robot!;
    match.setPhase(cameFrom.won ? "ko" : "lost", 400);
    if (cameFrom.won) {
      robot.hp = 0;
      robot.x = robot.previousX = 0.5;
      robot.go("off");
      player.go("win");
      player.frame = 200;
    } else {
      player.hp = 0;
      player.go("sit");
      robot.go("win");
    }
    game.ui.set({ menu: cameFrom.menu });
  }

  /** From now on, the way out leads to the start menu. */
  forgetWhereFrom() {
    this.cameFrom = null;
  }

  /** Somebody else is the customer now. */
  serve() {
    if (this.cameFrom !== "masters") this.cameFrom = null;
    this.stopShowing();
    this.sell();
  }

  /** Every step while the shop is open. */
  step() {
    const { player, match } = this.game;
    if (player.state === "stance" && !match.shots.list.length) {
      player.x = lerp(player.x, 0, 0.07);
    }
    if (this.showAfter > 0 && --this.showAfter === 0) player.input.want("lightPunch");
  }

  /** How far he has turned to show an outfit, in radians. */
  turnBy(seconds: number) {
    if (this.turn <= 0) return 0;
    this.turn = Math.max(0, this.turn - seconds / 1.25);
    return this.turn > 0 ? 2 * PI * ease.inOut(1 - this.turn) : 0;
  }

  stopShowing() {
    this.showAfter = 0;
    this.turn = 0;
  }

  /* ---------------- looking ---------------- */

  openTab(tab: ShopTab) {
    if (tab === this.tab) return;
    this.tab = tab;
    this.pick(this.picked);
  }

  /** Puts something in his hand or on his back, and lets him show it. */
  pick(id: ItemId) {
    this.show(id);
    if (isGear(id)) this.showAfter = 16;
    else this.turnRound();
  }

  private show(id: ItemId) {
    const { game } = this;
    const { player, match } = game;
    this.tab = isGear(id) ? "gear" : "outfits";
    player.wanted = null;
    player.move = null;
    if (player.state !== "stance") player.go("stance");
    match.shots.clear();
    if (isGear(id)) {
      this.picks[game.fighterId].gear = id;
      game.wearOwnClothes();
      player.bag = ["bare", id];
      player.ammo = fullAmmo();
      if (player.hand !== id) player.take(id);
    } else {
      this.picks[game.fighterId].outfits = id;
      player.bag = ["bare"];
      player.hand = "bare";
      game.dress(id);
    }
    game.ui.set({ menu: { kind: "shop", tab: this.tab, picked: id } });
  }

  private turnRound() {
    if (!this.game.calm) this.turn = 1;
  }

  /* ---------------- buying, carrying, wearing ---------------- */

  buy(id: ItemId) {
    const { game } = this;
    const { save } = game;
    const { price } = ITEMS[id];
    if (owns(save, id) || creditsOf(save) < price) {
      game.sound.play("deny");
      return;
    }
    const bought = { ...save, paid: { ...save.paid, [id]: price } };
    const { carries } = save.kit[game.fighterId];
    if (isGear(id)) {
      const room = carries.length < BAG_SIZE;
      game.keep(room ? withKit(bought, game.fighterId, { carries: [...carries, id] }) : bought);
      this.showAfter = 20;
    } else {
      game.keep(withKit(bought, game.fighterId, { wears: id }));
      this.turnRound();
    }
    game.sound.play("buy");
    game.scenery.stir(0.6);
    this.throwCoins();
  }

  /** Takes gear along, or leaves it behind. In a full bag it takes the place of the last thing. */
  carry(id: GearId) {
    const { game } = this;
    const { carries } = game.save.kit[game.fighterId];
    if (carries.includes(id)) {
      this.setCarries(carries.filter((other) => other !== id));
    } else {
      this.setCarries([...carries.slice(0, BAG_SIZE - 1), id]);
      this.showAfter = 16;
    }
    game.sound.play("swap");
  }

  private setCarries(carries: readonly GearId[]) {
    const { game } = this;
    game.keep(withKit(game.save, game.fighterId, { carries }));
  }

  wear(id: OutfitId) {
    const { game } = this;
    game.keep(withKit(game.save, game.fighterId, { wears: id }));
    game.sound.play("buy");
    this.turnRound();
  }

  private throwCoins() {
    const { particles, player, random } = this.game;
    for (let i = 0; i < 10; i++) {
      particles.emit(particles.pictures.coin, {
        x: player.x + (random.next() - 0.5) * 0.3,
        y: 0.6 + random.next() * 0.3,
        vx: (random.next() - 0.5) * 2,
        vy: 1 + random.next() * 1.4,
        gravity: 4.5,
        spin: (random.next() - 0.5) * 8,
        from: 0.055,
        to: 0.055,
        life: Math.trunc(40 + random.next() * 20),
        bounces: true,
      });
    }
  }
}
