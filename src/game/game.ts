import { FOES } from "./data/foes";
import { FloorEffects } from "./effects/floor";
import { LiveEffects } from "./effects/live-effects";
import { Particles } from "./effects/particles";
import { MOVES } from "./data/moves";
import { Actor } from "./fighter/actor";
import { ModelLibrary } from "./fighter/library";
import { ShotsView } from "./gear/shots-view";
import { listenToKeys } from "./keyboard";
import { clamp, FRAME } from "./math";
import { RobotRig } from "./robots/rig";
import { RobotView } from "./robots/robot-view";
import { celebrate } from "./rounds";
import { creditsOf, loadSave, storeSave, type Save } from "./save";
import { Crowd } from "./scene/crowd";
import { FollowCamera } from "./scene/follow-camera";
import { loadLettering } from "./scene/lettering";
import { vec } from "./scene/parts";
import { buildRoom } from "./scene/room";
import { Stage } from "./scene/stage";
import { Shop } from "./shop";
import { Controls } from "./sim/input";
import { APART, Match } from "./sim/match";
import { gearIn, type Hand, type Player } from "./sim/player";
import { Random } from "./sim/random";
import { Sound } from "./sound";
import type { Action, FighterId, GearId, LevelIndex, OutfitId, Tone } from "./types";
import { INITIAL_UI, type Contender, type Mood, type SideState, type UiStore } from "./ui-state";

/** On an upright screen, a fighter and a robot can't be this far apart, in metres. */
const APART_UPRIGHT = 1.3;
/** After this many steps in one go it gives up catching up. */
const MOST_STEPS = 7;
/** How long the card before a round takes to close, stays, and takes to open, in milliseconds. */
const CARD = { closes: 360, stays: 1500, opens: 340 };

const MOODS: Partial<Record<string, Mood>> = {
  ouch: "hurt",
  dizzy: "hurt",
  laugh: "laughing",
  tired: "tired",
};

/**
 * Everything around a fight: the room, the camera, the sound, the menus and what you have saved. The fight itself is
 * in `match`. It draws on a canvas in `container` and tells the interface what to show through `ui`. Make one with
 * `Game.start`, and call `dispose` when the page goes.
 */
export class Game {
  /** For everything that is only there to be looked at, and for fights alone. */
  readonly random = new Random();
  readonly sound = new Sound();
  readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  readonly stage: Stage;
  readonly crowd: Crowd;
  readonly particles: Particles;
  readonly effects = new LiveEffects(this);
  readonly controls: Controls;
  readonly shop = new Shop(this);
  readonly library: ModelLibrary;
  menuElement: HTMLElement | null = null;

  match: Match;
  /** Your place in the match. */
  you = 0;
  /** -1 turns the mat round, so you always see yourself on the left. */
  mirror: 1 | -1 = 1;
  /** You, and a friend when there is one. */
  readonly actors: [you: Actor, friend?: Actor];
  robotView: RobotView;

  paused = false;
  shake = 0;
  /** Seconds since the game began. */
  clock = 0;

  private readonly robotViews: readonly RobotView[];
  private readonly shotsView: ShotsView;
  private readonly room = buildRoom();
  private readonly camera: FollowCamera;
  private readonly floor: FloorEffects;
  private readonly stopping = new AbortController();
  private bannerTimer = 0;
  private calloutTimer = 0;
  private lastTime = 0;
  /** Time that hasn't been stepped yet, in seconds. */
  private behind = 0;
  /** How far the screen is between two steps, from 0 to 1. */
  private alpha = 0;

  private constructor(
    container: HTMLElement,
    readonly ui: UiStore,
  ) {
    const save = loadSave();
    ui.set({ save, shownCredits: creditsOf(save) });

    this.stage = new Stage(container);
    const { scene } = this.stage;
    scene.add(this.room);
    this.crowd = new Crowd(this.room, this.random);
    this.robotViews = FOES.map((foe) => new RobotView(new RobotRig(foe)));
    [this.robotView] = this.robotViews;
    scene.add(...this.robotViews.map(({ rig }) => rig.group));
    this.particles = new Particles(scene, this.random);
    this.controls = new Controls(this.showPressed);
    this.library = new ModelLibrary(this.stopping.signal);
    this.match = this.matchAlone(save.fighter);
    this.actors = [new Actor(this, this.match.players[0])];
    this.shotsView = new ShotsView(this);
    this.camera = new FollowCamera(this);
    this.floor = new FloorEffects(this);
  }

  /** Builds the room, loads the fighter and opens the start menu. Call `run` when that menu is on the page. */
  static async start(container: HTMLElement, ui: UiStore, signal: AbortSignal) {
    ui.set(INITIAL_UI);
    await loadLettering();
    signal.throwIfAborted();
    const game = new Game(container, ui);
    signal.addEventListener("abort", () => game.dispose(), { once: true });
    await game.loadFirstFighter();
    return game;
  }

  private async loadFirstFighter() {
    const [you] = this.actors;
    const onProgress = (progress: number) => this.ui.set({ progress });
    let { fighter } = this.save;
    try {
      await you.load(fighter, this.library, onProgress);
    } catch (error) {
      if (this.stopping.signal.aborted || fighter === "kid") throw error;
      fighter = "kid";
      await you.load(fighter, this.library, onProgress);
    }
    this.become(fighter);
    this.uploadWords();
    listenToKeys(this.keys, this.stopping.signal);
    this.showTitle();
  }

  /** Starts drawing. */
  run() {
    this.lastTime = performance.now();
    this.stage.renderer.setAnimationLoop(this.loop);
  }

  dispose() {
    this.stopping.abort();
    if (this.card) window.clearTimeout(this.card.timer);
    this.sound.dispose();
    this.stage.dispose();
  }

  /* ---------------- who is on the mat ---------------- */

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

  /** How much more height the camera leaves for the tallest of them. */
  get headroom() {
    return Math.max(...this.match.players.map(({ fighter }) => fighter.headroom));
  }

  private matchAlone(fighter: FighterId) {
    const { level } = this.save;
    const { random, effects, calm } = this;
    return new Match({ mode: "solo", fighters: [fighter], level, random, effects, calm });
  }

  /** Turns you into a loaded fighter. */
  private become(id: FighterId) {
    this.player.fighterId = id;
    this.player.hand = "bare";
    this.actors[0].enter(id, this.save.kit[id].wears);
    this.fitRoom();
  }

  /** The room is a little smaller around a grown man, so he doesn't look like a giant in it. */
  private fitRoom() {
    const { players } = this.match;
    this.room.scale.setScalar(Math.min(...players.map(({ fighter }) => fighter.roomScale)));
    const who = players.map(({ fighter }) => fighter.description).join(" and ");
    const label = `The playroom, with ${who} on a play mat`;
    this.stage.canvas.setAttribute("aria-label", label);
  }

  /** The other fighter is loaded the first time he is chosen. */
  async pickFighter(id: FighterId) {
    const [you] = this.actors;
    const busy = this.ui.get().fetching;
    if (id === this.fighterId || (busy && !("failed" in busy))) return;
    if (!you.has(id)) {
      const onProgress = (percent: number) => this.ui.set({ fetching: { fighter: id, percent } });
      onProgress(0);
      try {
        await you.load(id, this.library, onProgress);
      } catch (error) {
        if (this.stopping.signal.aborted) return;
        console.error(error);
        this.ui.set({ fetching: { fighter: id, failed: true } });
        return;
      }
    }
    this.ui.set({ fetching: null });
    if (this.phase !== "title") return;
    this.keep({ ...this.save, fighter: id });
    this.become(id);
    this.setUpRound(0);
    this.ui.set({ inRound: false });
  }

  dress(outfit: OutfitId) {
    this.actors[0].dress(outfit);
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

  /** You and a robot on your marks. `trying` is gear you don't have to own, to try it out. */
  setUpRound(round: number, options: { practice?: boolean; trying?: GearId } = {}) {
    const { match } = this;
    const bag: Hand[] = ["bare", ...this.save.kit[this.fighterId].carries];
    match.setUp(round, [bag], options);
    this.hush();
    this.controls.letGo();
    this.actors[0].gear.putAway();
    this.showRobot(round).reset();
    this.ui.set({
      inRound: true,
      roundLabel: options.practice ? "Practice" : `Fight ${round + 1} of 3`,
    });
  }

  private showRobot(round: number) {
    for (const view of this.robotViews) view.show(false);
    this.robotView = this.robotViews[round];
    this.robotView.show(true);
    return this.robotView;
  }

  showTitle = () => {
    this.shop.forgetWhereFrom();
    this.paused = false;
    this.match.setPhase("title");
    this.wearOwnClothes();
    this.setUpRound(0);
    this.ui.set({ menu: { kind: "title" }, inRound: false });
  };

  /** Starts a round. The first one also starts a new run over all three robots. */
  fight = (round: number) => {
    const { name, kind } = FOES[round];
    this.showCard({ name, looks: kind }, `Fight ${round + 1} of 3`, () => {
      const { match, player } = this;
      if (round === 0) match.steps = player.honey = player.bestCombo = 0;
      this.setUpRound(round);
      this.ui.set({ menu: null });
      match.setPhase("intro");
      player.go("bow");
    });
  };

  /** The same robot again, without the bow. */
  tryAgain = () => {
    this.paused = false;
    this.setUpRound(this.match.round);
    this.ui.set({ menu: null });
    this.match.setPhase("intro", 40);
  };

  /** Covers the screen with who fights whom. The round is made ready behind it, and waits for it to open. */
  private showCard(rival: Contender, text: string, makeReady: () => void) {
    if (this.card) return;
    const { ui, fighter, fighterId } = this;
    const you = { name: fighter.name, looks: this.save.kit[fighterId].wears };
    const card = { left: you, right: rival, text, opening: false };
    ui.set({ card });
    this.sound.play("whoosh");
    const open = () => {
      this.card = { next: null, timer: window.setTimeout(close, CARD.opens) };
      ui.set({ card: { ...card, opening: true } });
    };
    const close = () => {
      this.card = null;
      ui.set({ card: null });
    };
    const covered = () => {
      makeReady();
      this.sound.play("slam");
      this.card = { next: open, timer: window.setTimeout(open, CARD.stays) };
    };
    this.card = { next: null, timer: window.setTimeout(covered, CARD.closes) };
  }
  private card: { next: (() => void) | null; timer: number } | null = null;

  /** Anybody who has seen the card can go on. */
  skipCard = () => {
    if (!this.card?.next) return;
    window.clearTimeout(this.card.timer);
    this.card.next();
  };

  /** Practice against a robot who only stands there. */
  train = (trying?: GearId) => {
    const { match } = this;
    this.fromShop = this.phase === "shop";
    this.shop.stopShowing();
    this.wearOwnClothes();
    match.steps = 0;
    this.setUpRound(0, { practice: true, trying });
    this.player.honey = 100;
    this.ui.set({ menu: null });
    match.setPhase("fight");
    this.announce(gearIn(trying ?? "bare")?.name ?? "Try your moves", "go", 70);
  };
  private fromShop = false;

  pause = (paused = true) => {
    if (paused === this.paused || !["fight", "intro"].includes(this.phase)) return;
    this.paused = paused;
    if (paused) this.controls.letGo();
    this.ui.set({ menu: paused ? { kind: "paused", practice: this.match.practice } : null });
  };

  /** From the pause menu: back to where you came from. */
  quit = () => {
    this.paused = false;
    if (this.match.practice && this.fromShop) this.shop.open();
    else this.showTitle();
  };

  /** Tells the camera which menu to keep clear of. */
  watchMenu(element: HTMLElement | null) {
    this.menuElement = element;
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

  /* ---------------- controls ---------------- */

  private get playing() {
    return !this.paused && !this.card && (this.phase === "intro" || this.phase === "fight");
  }

  press = (action: Action, source: string) => {
    this.sound.wake();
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
    toggleSound: this.toggleSound,
    escape: () => {
      if (this.card) this.skipCard();
      else if (this.phase === "shop") this.shop.leave();
      else if (this.phase === "title") this.showTitle();
      else this.pause(!this.paused);
    },
    skip: this.skipCard,
    leave: (hidden: boolean) => {
      if (this.phase === "fight" && (hidden || !this.match.practice)) this.pause();
      else if (!hidden) this.controls.letGo();
    },
  };

  private showPressed = (key: Action | "swap", pressed: boolean) => {
    const before = this.ui.get().pressed;
    if (!!before[key] !== pressed) this.ui.set({ pressed: { ...before, [key]: pressed } });
  };

  /* ---------------- the loop ---------------- */

  private loop = (now: number) => {
    const seconds = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    if (!this.paused && !this.card?.next) this.catchUp(seconds);
    this.draw(this.paused ? 0 : seconds, seconds);
    this.sound.playMusic();
    this.stage.adaptTo(seconds);
  };

  /** Runs the fight in even steps, however fast the screen is. */
  private catchUp(seconds: number) {
    this.behind += seconds * this.match.slow;
    let steps = 0;
    for (; this.behind >= FRAME && steps < MOST_STEPS; steps++) {
      this.step();
      this.behind -= FRAME;
    }
    if (steps === MOST_STEPS) this.behind = 0;
    this.alpha = clamp(this.behind / FRAME, 0, 1);
  }

  /** One sixtieth of a second. */
  step() {
    const { match } = this;
    this.particles.step();
    if (this.bannerTimer > 0 && --this.bannerTimer === 0) this.announce("");
    if (this.calloutTimer > 0 && --this.calloutTimer === 0) this.ui.set({ callout: "" });
    this.crowd.step();
    if (this.shake > 0) this.shake *= 0.86;
    if (match.mode === "solo") {
      match.apart = this.stage.camera.aspect < 0.75 ? APART_UPRIGHT : APART;
    }
    if (!match.step([this.controls.take()])) return;
    if (match.phase === "shop") this.shop.step();
    celebrate(this);
  }

  /** After every step, the robot's body follows what he is doing. */
  poseRobot() {
    const { match } = this;
    if (match.robot) this.robotView.follow(match.robot, match.phaseFrame * FRAME);
  }

  /* ---------------- drawing ---------------- */

  /**
   * @param seconds since the last picture; 0 while paused
   * @param realSeconds the same, but it never stops
   */
  draw(seconds: number, realSeconds = seconds) {
    this.clock += seconds;
    const { alpha, match, floor, mirror } = this;
    for (const actor of this.actors) if (actor?.view) actor.update(seconds, alpha);
    this.shotsView.update(alpha);
    this.sprinkleStars();
    for (const actor of this.actors) if (actor?.view) floor.under(actor);
    if (match.robot) this.robotView.draw(match.robot, alpha, mirror);
    floor.underRobot();
    this.puffSmoke();
    floor.drawWave();
    this.crowd.draw(this.clock);
    this.camera.update(realSeconds);
    this.report();
    this.rollCredits();
    this.stage.render();
  }

  /** Stars fly round somebody during his super move. */
  private sprinkleStars() {
    const { match, particles, random, mirror } = this;
    if (match.hitStop > 0) return;
    for (const player of match.players) {
      if (player.state !== "attack" || !player.move!.super) continue;
      if (player.frame <= 14 || player.frame >= 62 || random.next() >= 0.6) continue;
      particles.emit(particles.pictures.star, {
        x: (player.x + (random.next() - 0.5) * 0.7) * mirror,
        y: 0.15 + random.next() * 0.6,
        z: 0.1 + random.next() * 0.25,
        vy: 0.5,
        from: 0.07,
        to: 0.02,
        life: 18,
        spin: 6,
      });
    }
  }

  /** Big Clunk's chimney smokes, and more so when he is angry. */
  private puffSmoke() {
    const { match, robotView, particles, mirror } = this;
    const { chimney, group, body } = robotView.rig;
    const { robot } = match;
    if (!robot || !chimney || !group.visible || this.paused || robot.hp <= 0) return;
    if (Math.random() >= (robot.angry ? 0.16 : 0.05)) return;
    spot.copy(chimney).applyMatrix4(body.matrixWorld);
    particles.emit(particles.pictures.cloud, {
      x: spot.x,
      y: spot.y,
      z: spot.z,
      vy: 0.3,
      vx: -0.05 * robot.facing * mirror,
      from: 0.04,
      to: 0.13,
      life: 36,
      tint: robot.angry ? "#ffd9c9" : "#ffffff",
    });
  }

  /** Tells the interface how the round is going. */
  private report() {
    const { ui, player, match, actors } = this;
    const { robot } = match;
    if (!ui.get().inRound) return;
    const before = ui.get();
    const { wears } = this.save.kit[this.fighterId];
    ui.set({
      you: same(before.you, {
        name: "You",
        hp: player.hp / 100,
        honey: Math.round(player.honey),
        outfit: wears,
        mood: MOODS[actors[0].view.look] ?? "calm",
        wins: match.wins[player.index],
        backIn: Math.ceil(player.backIn / 60),
      }),
      foe: robot
        ? same(before.foe, {
            name: robot.foe.name,
            hp: robot.hp / robot.maxHp,
            honey: null,
            outfit: null,
            mood: "calm",
            wins: 0,
            backIn: 0,
          })
        : before.foe,
      foeFace: robot ? `${robot.foe.kind} ${this.robotView.rig.face.shown}` : "",
      combo: player.combo,
      bag: same(before.bag, player.bag),
      hand: player.wanted ?? player.hand,
      ammo: same(before.ammo, player.ammo),
    });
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

  /** The robot's face, for the corner of the screen. */
  paintFoeFace(canvas: HTMLCanvasElement) {
    const { width, height } = canvas;
    const g = canvas.getContext("2d")!;
    const face = this.robotView.rig.face.canvas;
    g.clearRect(0, 0, width, height);
    g.drawImage(face, width * 0.1, height * 0.24, width * 0.8, height * 0.52);
  }

  /** Sends the comic words to the graphics card now, so the first hit doesn't stutter. */
  private uploadWords() {
    const words = new Set(["POW!", "BOP!", "WHAM!", "BONK!", "POP!", "FOOMP!"]);
    for (const { word } of Object.values(MOVES)) if (typeof word === "string") words.add(word);
    for (const word of words) this.stage.renderer.initTexture(this.particles.word(word));
  }
}

const spot = vec();

/** Keeps the old object when nothing in it has changed, so the interface doesn't draw it again. */
function same<T extends object>(before: T, now: T): T {
  const keys = Object.keys(now) as (keyof T)[];
  const equal =
    keys.length === Object.keys(before).length && keys.every((k) => before[k] === now[k]);
  return equal ? before : Array.isArray(now) ? ([...now] as unknown as T) : { ...now };
}

export type { SideState };
