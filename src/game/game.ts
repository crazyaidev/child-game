import { CardDoors } from "./card-doors";
import { scoreText } from "./cards";
import { FIGHTERS } from "./data/fighters";
import { FOES } from "./data/foes";
import { toldApart } from "./data/outfits";
import { FloorEffects } from "./effects/floor";
import { LiveEffects } from "./effects/live-effects";
import type { MoonWater } from "./effects/moon/moon-water";
import { YouMarker } from "./effects/marker";
import { Particles } from "./effects/particles";
import { Spotlight } from "./effects/spotlight";
import { Actor } from "./fighter/actor";
import { ModelLibrary } from "./fighter/library";
import { Gamepads } from "./gamepad";
import { ShotsView } from "./gear/shots-view";
import { listenToKeys } from "./keyboard";
import { LAST_MASTER, nextMaster } from "./ladder";
import { ARENA_EDGE, clamp, FRAME } from "./math";
import { Online } from "./online/online";
import { RobotRig } from "./robots/rig";
import { RobotView } from "./robots/robot-view";
import { celebrate, settleDuel } from "./rounds";
import { creditsOf, loadSave, storeSave, type Save } from "./save";
import { FollowCamera } from "./scene/follow-camera";
import { loadLettering } from "./scene/lettering";
import { Scenery } from "./scene/scenery";
import { Stage } from "./scene/stage";
import { Shop } from "./shop";
import { bringsCode, openGift, type Gift } from "./secret/gift";
import { Showcase } from "./showcase";
import { Controls, turnRound } from "./sim/input";
import { APART, CARD_CLOSES, CARD_OPENS, Match, RESULT_STEPS } from "./sim/match";
import { gearIn, type Hand, type Player } from "./sim/player";
import { Random } from "./sim/random";
import { Rival } from "./sim/rival";
import { Sound } from "./sound";
import type {
  Action,
  FighterId,
  GearId,
  LevelIndex,
  MasterId,
  OutfitId,
  StageId,
  Tone,
} from "./types";
import {
  INITIAL_UI,
  NOBODY,
  type Contender,
  type Goal,
  type SideState,
  type UiStore,
} from "./ui-state";

/** On an upright screen, two can't be this far apart, in metres. */
const APART_UPRIGHT = 1.7;
/** Every fighter takes some sixty megabytes of pictures, so no more than this many stay in memory. */
const MOST_FIGHTERS = 4;
/** After this many steps in one go it gives up catching up. */
const MOST_STEPS = 7;
/** How long the card before a round stays, in milliseconds. */
const CARD_STAYS = 1500;

/**
 * Everything around a fight: the place, the camera, the sound, the menus and what you have saved. The fight itself is
 * in `match`. It draws on a canvas in `container` and tells the interface what to show through `ui`. Make one with
 * `Game.start`, and call `dispose` when the page goes.
 */
export class Game {
  /** For everything that is only there to be looked at, and for fights alone. */
  readonly random = new Random();
  readonly sound = new Sound();
  readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  readonly stage: Stage;
  readonly scenery: Scenery;
  readonly particles: Particles;
  readonly effects = new LiveEffects(this);
  readonly controls: Controls;
  readonly shop = new Shop(this);
  readonly showcase = new Showcase(this);
  readonly online = new Online(this);
  readonly doors: CardDoors;
  readonly library: ModelLibrary;
  menuElement: HTMLElement | null = null;
  bannersElement: HTMLElement | null = null;

  match: Match;
  /** Your place in the match. */
  you = 0;
  /** The master you are fighting, or the last one. */
  duel: MasterId | null = null;
  /** Presses the buttons for that master. */
  private rival: Rival | null = null;
  /** -1 turns everything round, so against a friend you always see yourself on the left. */
  mirror: 1 | -1 = 1;
  /** Everybody you see: you, and a friend when there is one. */
  actors: readonly [you: Actor, friend?: Actor];
  robotView: RobotView;

  paused = false;
  shake = 0;
  /** Seconds since the game began. */
  clock = 0;

  /** The same two, on the platform or not. */
  private readonly cast: [you: Actor, friend: Actor];
  private readonly robotViews: readonly RobotView[];
  private readonly shotsView: ShotsView;
  private readonly camera: FollowCamera;
  private readonly floor: FloorEffects;
  private readonly marker: YouMarker;
  readonly spot: Spotlight;
  /** What the technique that is on no list looks like. It is only here when somebody can do it. */
  moon: MoonWater | null = null;
  private readonly pads: Gamepads;
  private readonly stopping = new AbortController();
  private bannerTimer = 0;
  private calloutTimer = 0;
  private lastTime = 0;
  /** Time that hasn't been stepped yet, in seconds. */
  private behind = 0;
  /** How far the screen is between two steps, from 0 to 1. */
  private alpha = 0;

  /** @param gift for the technique that is on no list, if this is the device of whoever knows it */
  private constructor(
    container: HTMLElement,
    readonly ui: UiStore,
    readonly gift: Gift | null,
  ) {
    const save = loadSave();
    const thumbs = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    ui.set({ save, shownCredits: creditsOf(save), device: thumbs ? "touch" : "keys" });

    this.stage = new Stage(container);
    const { scene } = this.stage;
    this.scenery = new Scenery(this.stage);
    this.robotViews = FOES.map((foe) => new RobotView(new RobotRig(foe)));
    [this.robotView] = this.robotViews;
    scene.add(...this.robotViews.map(({ rig }) => rig.group));
    this.particles = new Particles(scene, this.random);
    this.controls = new Controls(this.showPressed);
    this.library = new ModelLibrary(this.stopping.signal);
    this.doors = new CardDoors(ui, this.sound);
    this.match = this.matchAlone(save.fighter);
    const [you] = this.match.players;
    this.cast = [new Actor(this, you), new Actor(this, you)];
    this.actors = [this.cast[0]];
    this.shotsView = new ShotsView(this);
    this.camera = new FollowCamera(this);
    this.floor = new FloorEffects(this);
    this.marker = new YouMarker(this);
    this.spot = new Spotlight(this);
    this.pads = new Gamepads(this.keys);
  }

  /** Builds the first place, loads the fighter and opens the start menu. Call `run` when that menu is on the page. */
  static async start(container: HTMLElement, ui: UiStore, signal: AbortSignal) {
    ui.set(INITIAL_UI);
    const [{ gift, news }] = await Promise.all([openGift(), loadLettering()]);
    signal.throwIfAborted();
    ui.set({ news });
    const game = new Game(container, ui, gift);
    signal.addEventListener("abort", () => game.dispose(), { once: true });
    await game.loadFirstFighter();
    return game;
  }

  private async loadFirstFighter() {
    const [you] = this.actors;
    const onProgress = (progress: number) => this.ui.set({ progress });
    const { fighter } = this.save;
    await Promise.all([you.load(fighter, this.library, onProgress), this.gift && this.loadMoon()]);
    this.become(fighter);
    const { signal } = this.stopping;
    listenToKeys({ ...this.keys, combination: this.gift?.combination ?? null }, signal);
    this.online.watchPage(signal);
    this.watchAddress(signal);
    this.showTitle();
  }

  /** The technique works without it, too. It is only much less to look at. */
  async loadMoon() {
    if (this.moon) return;
    try {
      const { MoonWater } = await import("./effects/moon/moon-water");
      this.moon ??= new MoonWater(this);
    } catch (error) {
      console.warn("The night didn’t arrive", error);
    }
  }

  /** Looks out for a code in the address. And whoever has one holds down keys that can also close the page. */
  private watchAddress(signal: AbortSignal) {
    window.addEventListener(
      "hashchange",
      () => {
        if (bringsCode()) window.location.reload();
      },
      { signal },
    );
    window.addEventListener(
      "beforeunload",
      (event) => {
        if (this.gift && this.playing) event.preventDefault();
      },
      { signal },
    );
  }

  /** Starts drawing. */
  run() {
    this.lastTime = performance.now();
    this.stage.renderer.setAnimationLoop(this.loop);
  }

  dispose() {
    this.stopping.abort();
    this.online.hangUp();
    window.clearTimeout(this.holding);
    this.sound.dispose();
    this.stage.dispose();
  }

  /* ---------------- who is there ---------------- */

  get phase() {
    return this.match.phase;
  }

  get player(): Player {
    return this.match.players[this.you];
  }

  get robot() {
    return this.match.robot;
  }

  get fighterId() {
    return this.player.fighterId;
  }

  get fighter() {
    return this.player.fighter;
  }

  private matchAlone(fighter: FighterId) {
    const { level } = this.save;
    const { random, effects, calm } = this;
    const gifted = [this.gift !== null];
    return new Match({ mode: "solo", fighters: [fighter], level, random, effects, calm, gifted });
  }

  /** Turns you into a loaded fighter. */
  private become(id: FighterId) {
    this.player.fighterId = id;
    this.player.hand = "bare";
    this.actors[0].enter(id, this.save.kit[id].wears);
    this.goTo(FIGHTERS[id].home);
  }

  /** Downloads a fighter, and gets him ready for you or for whoever you meet. */
  async prepare(id: FighterId, who: "you" | "friend", onProgress?: (percent: number) => void) {
    await this.cast[who === "you" ? 0 : 1].load(id, this.library, onProgress);
    this.forgetOthers(id);
  }

  /** Whoever hasn't been looked at for the longest time leaves the memory, unless he is still needed. */
  private forgetOthers(id: FighterId) {
    this.recent = [id, ...this.recent.filter((other) => other !== id)];
    const needed = [
      this.save.fighter,
      this.duel,
      this.online.friend?.fighter,
      ...this.actors.map((actor) => actor!.view?.model.id),
    ];
    for (const old of this.recent.slice(MOST_FIGHTERS)) {
      if (needed.includes(old)) continue;
      for (const actor of this.cast) actor.forget(old);
      this.library.forget(old);
      this.recent = this.recent.filter((other) => other !== old);
    }
  }
  /** Who has been looked at, the last one first. */
  private recent: FighterId[] = [];

  /**
   * Puts the players of a match on the platform. Their fighters have to be ready.
   *
   * @param you your place in it
   * @param outfits what each of them wears
   * @param place where they meet
   */
  enter(match: Match, you: number, outfits: readonly OutfitId[], place: StageId) {
    const [first, second] = this.cast;
    this.match = match;
    this.you = you;
    this.mirror = you && match.mode === "versus" ? -1 : 1;
    this.actors = match.players.length > 1 ? this.cast : [first];
    if (match.players.length < 2) second.leave();
    for (const [i, player] of match.players.entries()) {
      const actor = i === you ? first : second;
      actor.player = player;
      actor.enter(player.fighterId, outfits[i]);
      // in a team they stand side by side
      actor.depth = match.mode === "team" ? (actor === first ? 0.07 : -0.13) : 0;
    }
    this.goTo(place);
    this.spot.prepare();
    this.showRobot(match.robot && match.round);
  }

  /** Starts an online match, behind the card that covers it. */
  beginShared(match: Match, you: number, outfits: readonly OutfitId[]) {
    this.duel = this.rival = null;
    const [host] = match.players;
    this.beginMatch(match, you, outfits, match.mode === "team" ? "hall" : host.fighter.home);
  }

  private beginMatch(match: Match, you: number, outfits: readonly OutfitId[], place: StageId) {
    this.paused = false;
    this.behind = 0;
    this.hush();
    this.controls.letGo();
    this.enter(match, you, outfits, place);
    for (const actor of this.actors) actor!.gear.putAway();
    this.ui.set({ menu: null, inRound: true });
  }

  /** You and somebody else, opposite each other, while you choose. Both have to be ready. */
  standOpposite(
    fighters: readonly [FighterId, FighterId],
    you: number,
    outfits: readonly OutfitId[],
    place: StageId,
  ) {
    const { random, effects, calm } = this;
    const match = new Match({ mode: "versus", fighters, level: 1, random, effects, calm });
    match.setUp(0, [["bare"], ["bare"]]);
    match.setPhase("title");
    this.rival = null;
    this.hush();
    this.enter(match, you, outfits, place);
    this.ui.set({ inRound: false });
  }

  /** Only you again. */
  enterAlone() {
    const { fighter, kit } = this.save;
    this.duel = this.rival = null;
    this.enter(this.matchAlone(fighter), 0, [kit[fighter].wears], FIGHTERS[fighter].home);
  }

  /** Changes the place, and what is said about it to people who can't see it. */
  private goTo(place: StageId) {
    this.scenery.show(place);
    this.particles.dustTint = this.scenery.place!.dust;
    const who = this.match.players.map(({ fighter }) => fighter.name).join(" and ");
    this.stage.canvas.setAttribute("aria-label", `${this.scenery.place!.says}, with ${who}`);
  }

  /** Whom you want to be. He may still be on his way. */
  private wanted: FighterId | null = null;

  /** Gets somebody ready who has just been picked. Returns false if he didn't arrive, or nobody wants him any more. */
  private async bring(id: FighterId, who: "you" | "friend") {
    const { ui } = this;
    const { signal } = this.stopping;
    this.wanted = id;
    const tell = (state: { percent: number } | { failed: true }) => {
      if (this.wanted === id) ui.set({ fetching: { fighter: id, ...state } });
    };
    ui.set({ fetching: null });
    try {
      await this.prepare(id, who, (percent) => tell({ percent }));
    } catch (error) {
      if (!signal.aborted) {
        console.error(error);
        tell({ failed: true });
      }
      return false;
    }
    if (this.wanted !== id || signal.aborted) return false;
    ui.set({ fetching: null });
    return true;
  }

  /** Turns you into somebody else as soon as he is here, unless you have changed your mind by then. */
  async pickFighter(id: FighterId) {
    if (!(await this.bring(id, "you"))) return;
    if (!["title", "select", "shop"].includes(this.phase) || id === this.save.fighter) return;
    this.keep({ ...this.save, fighter: id });
    if (this.online.together) return;
    this.become(id);
    if (this.phase === "shop") {
      this.shop.serve();
      return;
    }
    this.standAlone();
    this.showcase.begin();
  }

  dress(outfit: OutfitId) {
    this.cast[0].dress(outfit);
  }

  /** What you wear when you aren't trying something on. */
  wearOwnClothes() {
    this.dress(this.save.kit[this.fighterId].wears);
  }

  /* ---------------- what is kept ---------------- */

  get save() {
    return this.ui.get().save;
  }

  keep(save: Save) {
    this.ui.set({ save });
    storeSave(save);
    this.online.tellFriend();
  }

  setLevel(level: LevelIndex) {
    this.keep({ ...this.save, level });
    this.match.setLevel(level);
  }

  /* ---------------- phases and menus ---------------- */

  /** Nothing over their heads. */
  hush() {
    this.announce("");
    this.say("", 0);
  }

  /** You and a wooden man on your marks. `trying` is gear you don't have to own, to try it out. */
  setUpRound(round: number, options: { practice?: boolean; trying?: GearId } = {}) {
    const { match } = this;
    const bag: Hand[] = ["bare", ...this.save.kit[this.fighterId].carries];
    match.setUp(round, [bag], options);
    this.hush();
    this.controls.letGo();
    this.actors[0].gear.putAway();
    this.showRobot(round).reset();
    this.ui.set({ inRound: true });
  }

  /** The wooden man of a round, or none. */
  private showRobot(round: number | null) {
    for (const view of this.robotViews) view.show(false);
    this.robotView = this.robotViews[round ?? 0];
    this.robotView.show(round !== null);
    return this.robotView;
  }

  /** Nobody but you, in the middle, with nothing in your hands. */
  standAlone() {
    const { match } = this;
    match.setUp(0, [["bare"]]);
    this.player.hand = "bare";
    this.player.reset(0);
    this.player.power = 0;
    match.robot!.stopAndWait(ARENA_EDGE);
    this.showRobot(null);
    this.hush();
    this.controls.letGo();
    this.actors[0].gear.putAway();
    this.ui.set({ inRound: false });
  }

  showTitle = () => {
    this.online.leave();
    this.shop.forgetWhereFrom();
    this.alone("title");
    this.ui.set({ menu: { kind: "title" } });
  };

  /** Back from whatever match there was, to you by yourself. */
  private alone(phase: "title" | "select") {
    if (this.match.mode !== "solo") this.enterAlone();
    this.paused = false;
    this.wanted = null;
    this.ui.set({ fetching: null });
    this.match.setPhase(phase);
    this.wearOwnClothes();
    this.goTo(this.fighter.home);
    this.standAlone();
  }

  /** Choose a fighter, who shows what he can do meanwhile. */
  chooseFor = (goal: Goal) => {
    this.alone("select");
    this.ui.set({ menu: { kind: "select", goal } });
    this.showcase.begin();
  };

  /** The fighter is chosen. */
  goOn = (goal: Goal) => {
    if (goal === "masters") this.openLadder();
    else if (goal === "men") void this.fight(0);
    else this.train();
  };

  /* ---------------- the eight masters ---------------- */

  openLadder = (master?: MasterId) => {
    this.paused = false;
    void this.pickMaster(master ?? nextMaster(this.save) ?? LAST_MASTER);
  };

  /** Has a look at a master, before you challenge him. */
  pickMaster = async (master: MasterId) => {
    const { fighter, kit } = this.save;
    this.ui.set({ menu: { kind: "ladder", picked: master }, inRound: false });
    if (!(await this.bring(master, "friend"))) return;
    if (this.ui.get().menu?.kind !== "ladder") return;
    const { home } = FIGHTERS[master];
    this.standOpposite([fighter, master], 0, toldApart(kit[fighter].wears, master), home);
  };

  /** A match against a master: whoever wins two rounds. */
  challenge = async (master: MasterId) => {
    if (this.doors.showing) return;
    const { save, random, effects, calm } = this;
    const { fighter, kit, level } = save;
    const outfits = toldApart(kit[fighter].wears, master);
    const [left, right] = [fighter, master].map((id, i): Contender => ({
      name: FIGHTERS[id].name,
      looks: outfits[i],
    }));
    const closed = this.doors.close({ left, right, text: "Win two rounds" });
    const [, arrived] = await Promise.all([closed, this.bring(master, "friend")]);
    if (this.stopping.signal.aborted) return;
    if (!arrived) {
      this.doors.open();
      return;
    }
    const match = new Match({
      mode: "versus",
      fighters: [fighter, master],
      level,
      random,
      effects,
      calm,
      gifted: [this.gift !== null, false],
    });
    match.begin([["bare"], ["bare"]]);
    this.beginMatch(match, 0, outfits, FIGHTERS[master].home);
    this.duel = master;
    // the last one is a class of his own
    const plays = master === LAST_MASTER ? Math.min(level + 1, 3) : level;
    this.rival = new Rival(match, 1, plays as LevelIndex);
  };

  /* ---------------- the wooden men ---------------- */

  /** Starts a round. The first one also starts a new run over all three wooden men. */
  fight = async (round: number) => {
    if (this.doors.showing) return;
    const { name, kind } = FOES[round];
    const you = { name: this.fighter.name, looks: this.save.kit[this.fighterId].wears };
    const text = `Wooden man ${round + 1} of ${FOES.length}`;
    await this.doors.close({ left: you, right: { name, looks: kind }, text });
    if (this.match.mode !== "solo") this.enterAlone();
    const { match, player } = this;
    this.wearOwnClothes();
    this.goTo("hall");
    if (round === 0) match.steps = player.power = player.bestCombo = 0;
    this.setUpRound(round);
    this.ui.set({ menu: null });
    match.setPhase("intro");
    player.go("bow");
    this.holding = window.setTimeout(this.skipCard, CARD_STAYS);
  };
  /** The fight waits until the card before it opens. */
  private holding = 0;

  /** Anybody who has seen the card can go on. */
  skipCard = () => {
    const { match } = this;
    if (this.holding) {
      window.clearTimeout(this.holding);
      this.holding = 0;
      this.doors.open();
    } else if (this.duel && match.phase === "intro" && match.phaseFrame < -CARD_OPENS) {
      match.phaseFrame = -CARD_OPENS;
    }
  };

  /** The same one again. */
  tryAgain = () => {
    if (this.duel) {
      void this.challenge(this.duel);
      return;
    }
    this.paused = false;
    this.setUpRound(this.match.round);
    this.ui.set({ menu: null });
    this.match.setPhase("intro", 40);
  };

  /** Practice against a wooden man who only stands there. */
  train = (trying?: GearId) => {
    this.fromShop = this.phase === "shop";
    if (this.match.mode !== "solo") this.enterAlone();
    const { match } = this;
    this.shop.stopShowing();
    this.wearOwnClothes();
    this.goTo("hall");
    match.steps = 0;
    this.setUpRound(0, { practice: true, trying });
    this.player.power = 100;
    this.ui.set({ menu: null });
    match.setPhase("fight");
    this.announce(gearIn(trying ?? "bare")?.name ?? "Training", "go", 70);
  };
  private fromShop = false;

  pause = (paused = true) => {
    if (paused === this.paused || !["fight", "intro"].includes(this.phase)) return;
    this.paused = paused;
    if (paused) this.controls.letGo();
    this.ui.set({ menu: paused ? { kind: "paused", during: this.goal } : null });
    this.online.tellFriend();
  };

  /** What is being played. */
  private get goal(): Goal | "online" {
    if (this.duel) return "masters";
    if (this.match.practice) return "training";
    return this.match.mode === "solo" ? "men" : "online";
  }

  /** From the pause menu: back to where you came from. */
  quit = () => {
    this.paused = false;
    const { goal } = this;
    if (goal === "masters") this.openLadder(this.duel!);
    else if (goal === "training" && this.fromShop) this.shop.open();
    else if (goal === "online") this.showTitle();
    else this.chooseFor(goal);
  };

  /** Tells the camera which menu to keep clear of. */
  watchMenu(element: HTMLElement | null) {
    this.menuElement = element;
  }

  /** The same for the row of banners along the top. */
  watchBanners(element: HTMLElement | null) {
    this.bannersElement = element;
  }

  /* ---------------- words on screen ---------------- */

  /** The big words in the middle. */
  announce(text: string, tone: Tone = "go", steps = 60) {
    const id = this.ui.get().banner.id + 1;
    this.ui.set({ banner: { text, tone, seconds: steps / 60, id } });
    this.bannerTimer = steps;
  }

  /** The small words at the side. */
  say(text: string, steps = this.match.practice ? 80 : 60) {
    this.ui.set({ callout: text });
    this.calloutTimer = steps;
  }

  /** Somebody begins a super move. */
  spotlight(player: number, name: string) {
    this.spot.turnTo(player);
    this.announce(name, "super", 70);
  }

  /* ---------------- controls ---------------- */

  private get playing() {
    if (this.paused || this.holding || this.doors.closed) return false;
    return this.phase === "intro" || this.phase === "fight";
  }

  press = (action: Action, source: string) => {
    this.sound.wake();
    const device = source === "touch" ? "touch" : source.startsWith("pad") ? "pad" : "keys";
    this.ui.set({ device });
    this.controls.press(action, source);
  };

  release = (action: Action, source: string) => this.controls.release(action, source);

  /** @param hand something from the bag; without it, the next thing */
  swapTo = (hand?: Hand) => {
    this.sound.wake();
    this.controls.askFor(hand && this.player.bag.indexOf(hand));
  };

  toggleSound = () => {
    this.sound.wake();
    this.sound.toggle();
    this.ui.set({ soundOn: this.sound.on });
  };

  private readonly keys = {
    playing: () => this.playing,
    press: this.press,
    release: this.release,
    swap: (place?: number) => {
      this.sound.wake();
      this.controls.askFor(place);
      if (place === undefined) this.showPressed("swap", true);
    },
    swapReleased: () => this.showPressed("swap", false),
    trance: () => {
      this.sound.wake();
      this.controls.askForTrance();
    },
    toggleSound: this.toggleSound,
    escape: () => {
      if (this.doors.showing) this.skipCard();
      else if (this.phase === "shop") this.shop.leave();
      else if (this.phase === "title" || this.phase === "select") this.showTitle();
      else this.pause(!this.paused);
    },
    skip: this.skipCard,
    leave: (hidden: boolean) => {
      // two windows next to each other are a fine way to play
      const stops = hidden || !this.online.shared;
      if (this.phase === "fight" && stops) this.pause();
      else this.controls.letGo();
      this.online.tellFriend();
    },
    back: this.online.tellFriend,
  };

  private showPressed = (key: Action | "swap", pressed: boolean) => {
    const before = this.ui.get().pressed;
    if (!!before[key] !== pressed) this.ui.set({ pressed: { ...before, [key]: pressed } });
  };

  /* ---------------- the loop ---------------- */

  private loop = (now: number) => {
    const seconds = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.pads.look(now);
    const steps = this.paused || this.holding ? 0 : this.catchUp(seconds);
    this.online.afterSteps(steps);
    this.draw(this.paused ? 0 : seconds, seconds);
    this.sound.hush(this.match.trance !== null);
    this.sound.playMusic(this.phase === "fight" || this.phase === "intro");
    // it is worth a few slow pictures
    if (!this.moon?.darkness) this.stage.adaptTo(seconds);
  };

  /** Runs the fight in even steps, however fast the screen is. Returns how many. */
  private catchUp(seconds: number) {
    this.behind += seconds * this.match.slow * this.online.pace;
    let steps = 0;
    for (; this.behind >= FRAME && steps < MOST_STEPS; steps++) {
      if (this.online.stuck) {
        this.behind = 0;
        break;
      }
      this.step();
      this.behind -= FRAME;
    }
    if (steps === MOST_STEPS) this.behind = 0;
    this.alpha = clamp(this.behind / FRAME, 0, 1);
    return steps;
  }

  /** One sixtieth of a second. */
  step() {
    const { match, controls, online } = this;
    this.particles.step();
    if (this.bannerTimer > 0 && --this.bannerTimer === 0) this.announce("");
    if (this.calloutTimer > 0 && --this.calloutTimer === 0) this.ui.set({ callout: "" });
    this.spot.step();
    if (this.shake > 0) this.shake *= 0.86;
    if (online.shared) {
      const bits = controls.take();
      online.shared.step(this.mirror < 0 ? turnRound(bits) : bits);
      return;
    }
    match.apart = this.stage.camera.aspect < 0.75 ? APART_UPRIGHT : APART;
    const bits = [controls.take()];
    if (this.rival) bits.push(this.rival.next());
    if (!match.step(bits)) return;
    if (match.phase === "shop") this.shop.step();
    else if (match.phase === "select") this.showcase.step();
    if (this.duel) this.followDuel();
    celebrate(this, match);
  }

  /** The card opens before the first round, and the last one is followed by a menu. */
  private followDuel() {
    const { phase, phaseFrame, champion, round, wins } = this.match;
    if (phase === "intro" && phaseFrame >= -CARD_OPENS) this.doors.open();
    if (phase === "point" && phaseFrame === RESULT_STEPS - CARD_CLOSES && champion === null) {
      const [left, right] = this.actors.map((actor): Contender => ({
        name: actor!.player.fighter.name,
        looks: actor!.outfit,
      }));
      const text = scoreText(round + 1, wins[0], wins[1], right.name);
      void this.doors.close({ left, right, text });
    }
    if (phase === "over" && this.rival) {
      this.rival = null;
      settleDuel(this, this.duel!);
    }
  }

  /** An online match has gone back a few steps. Whoever stands somewhere else now glides there. */
  smoothOver(before: readonly number[]) {
    for (const actor of this.actors) {
      const { index, previousX } = actor!.player;
      actor!.view.slipBy(before[index] - previousX);
    }
  }

  /** After every step, the wooden man's body follows what he is doing. */
  poseRobot() {
    const { robot, round, phaseFrame } = this.match;
    if (!robot) return;
    // against two friends, the next one comes without going back to a menu
    if (this.robotView.foe.kind !== robot.foe.kind) this.showRobot(round).reset();
    this.robotView.follow(robot, phaseFrame * FRAME);
  }

  /* ---------------- drawing ---------------- */

  /**
   * @param seconds since the last picture; 0 while paused
   * @param realSeconds the same, but it never stops
   */
  draw(seconds: number, realSeconds = seconds) {
    this.clock += seconds;
    const { alpha, match, floor, mirror, moon } = this;
    moon?.follow(seconds, alpha);
    for (const actor of this.actors) actor!.update(seconds, alpha);
    this.shotsView.update(alpha);
    this.glow();
    for (const actor of this.cast) if (actor.view) floor.under(actor);
    if (match.robot) this.robotView.draw(match.robot, alpha, mirror);
    floor.underRobot();
    floor.drawWave();
    this.marker.draw();
    this.spot.draw();
    this.scenery.draw(this.clock, seconds, this.calm);
    this.camera.update(realSeconds);
    moon?.draw();
    this.report();
    this.rollCredits();
    this.stage.render();
  }

  /** Sparks of their own colour rise round somebody during a super move. */
  private glow() {
    const { match, particles, random, mirror } = this;
    if (match.hitStop > 0) return;
    for (const player of match.players) {
      if (player.state !== "attack" || player.move!.rank < 4) continue;
      if (player.frame > player.move!.active[1] || random.next() >= 0.7) continue;
      particles.emit(particles.pictures.ember, {
        x: (player.x + (random.next() - 0.5) * 0.7) * mirror,
        y: player.y + random.next() * 0.5,
        z: -0.25 + random.next() * 0.5,
        vy: 0.5 + random.next() * 0.6,
        from: 0.035,
        to: 0.006,
        life: 26,
        tint: player.fighter.dye,
      });
    }
  }

  /** Tells the interface how the round is going. */
  private report() {
    const { ui, player, match, actors, online } = this;
    const before = ui.get();
    if (!before.inRound) return;
    const { robot, mode } = match;
    const [you, other] = actors;
    const { shared } = online;
    const otherSide = other && this.sideOf(other, shared ? online.friendName : undefined);
    const { save } = before;
    ui.set({
      you: same(before.you, this.sideOf(you, shared ? save.name.trim() || "You" : undefined)),
      partner: otherSide && robot ? same(before.partner ?? otherSide, otherSide) : null,
      foe: robot
        ? same(before.foe, {
            ...NOBODY,
            name: robot.foe.name,
            short: robot.foe.name.replace("The ", ""),
            hp: robot.hp / robot.maxHp,
            looks: robot.foe.kind,
          })
        : same(before.foe, otherSide ?? NOBODY),
      roundLabel: roundLabel(match),
      trance: match.trance !== null,
      mode,
      padded: match.padded,
      clock: match.clock,
      combo: player.combo,
      bag: same(before.bag, player.bag),
      hand: player.wanted ?? player.hand,
      ammo: same(before.ammo, player.ammo),
    });
  }

  private sideOf({ player, outfit }: Actor, called?: string): SideState {
    const { name, short } = player.fighter;
    return {
      name: called ?? name,
      short: called ?? short,
      hp: player.hp / 100,
      power: Math.round(player.power),
      looks: outfit,
      dye: player.fighter.dye,
      wins: this.match.wins[player.index],
      backIn: Math.ceil(player.backIn / 60),
    };
  }

  /** Lets the number in the purse run towards what you really have. */
  private rollCredits() {
    const { shownCredits: shown, save } = this.ui.get();
    const credits = creditsOf(save);
    if (shown === credits) return;
    const gap = credits - shown;
    const step = Math.max(1, Math.ceil(Math.abs(gap) / 14));
    const next = this.calm || Math.abs(gap) <= step ? credits : shown + Math.sign(gap) * step;
    this.ui.set({ shownCredits: next });
    if (gap > 0 && this.match.phaseFrame % 5 === 0) this.sound.play("tick");
  }
}

function roundLabel({ mode, practice, round }: Match) {
  if (practice) return "Training";
  return mode === "versus" ? `Round ${round + 1}` : `${round + 1} of ${FOES.length}`;
}

/** Keeps the old object when nothing in it has changed, so the interface doesn't draw it again. */
function same<T extends object>(before: T, now: T): T {
  const keys = Object.keys(now) as (keyof T)[];
  const equal =
    keys.length === Object.keys(before).length && keys.every((k) => before[k] === now[k]);
  return equal ? before : Array.isArray(now) ? ([...now] as unknown as T) : { ...now };
}
