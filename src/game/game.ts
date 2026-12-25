import { FIGHTERS, type Fighter, type Look } from "./data/fighters";
import { FOES } from "./data/foes";
import { fullAmmo, noRefill } from "./data/gear";
import { MOVES } from "./data/moves";
import { FloorEffects, type FloorWave } from "./effects/floor";
import { Particles } from "./effects/particles";
import { SwingTrails } from "./effects/swing-trails";
import { loadFighter } from "./fighter/model";
import { gearIn, Player, type Hand } from "./fighter/player";
import type { Wearer } from "./outfits/tailor";
import { FighterView, lookFor } from "./fighter/view";
import { GearView } from "./gear/gear-view";
import { Shots } from "./gear/shots";
import { Input, listenToKeys } from "./input";
import { clamp, FRAME, lerp, MAT_EDGE } from "./math";
import { Random } from "./random";
import { Habits } from "./robots/habits";
import { RobotRig } from "./robots/rig";
import { Robot } from "./robots/robot";
import { stepPhase } from "./rounds";
import { creditsOf, loadSave, storeSave, type Save } from "./save";
import { Crowd } from "./scene/crowd";
import { FollowCamera } from "./scene/follow-camera";
import { loadLettering } from "./scene/lettering";
import { vec } from "./scene/parts";
import { buildRoom } from "./scene/room";
import { Stage } from "./scene/stage";
import { Shop } from "./shop";
import { Sound } from "./sound";
import type { Action, FighterId, GearId, LevelIndex, OutfitId, Phase } from "./types";
import { INITIAL_UI, type Mood, type UiStore } from "./ui-state";

/** The most the two may be apart, in metres. On an upright screen it is less. */
const APART = 2.05;
const APART_UPRIGHT = 1.3;
/** After this many steps in one go it gives up catching up. */
const MOST_STEPS = 7;

const WAVE = {
  damage: 11,
  stun: 24,
  push: 1.2,
  height: "low",
  knocksDown: true,
  heavy: true,
} as const;
const MOODS: Partial<Record<Look, Mood>> = {
  ouch: "hurt",
  dizzy: "hurt",
  laugh: "laughing",
  tired: "tired",
};

export interface RoundStats {
  /** Steps fought, over all rounds in a row. */
  steps: number;
  bestCombo: number;
  roundCombo: number;
  /** Hits that landed on his guard this round. */
  guarded: number;
}
const noStats = (): RoundStats => ({ steps: 0, bestCombo: 0, roundCombo: 0, guarded: 0 });

/**
 * The whole game, without its interface. It draws on a canvas in `container` and tells the interface what to show
 * through `ui`. Make one with `Game.start`, and call `dispose` when the page goes.
 */
export class Game implements Wearer {
  readonly random = new Random();
  readonly sound = new Sound();
  readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  readonly stage: Stage;
  readonly crowd: Crowd;
  readonly particles: Particles;
  readonly robots: readonly RobotRig[];
  readonly player: Player;
  readonly shots: Shots;
  readonly habits = new Habits();
  readonly input: Input;
  readonly shop: Shop;
  readonly gearView: GearView;
  readonly waves: FloorWave[] = [];
  menuElement: HTMLElement | null = null;

  phase: Phase = "load";
  /** Steps since the phase began. */
  phaseFrame = 0;
  /** 0, 1 or 2. */
  round = 0;
  practice = false;
  paused = false;
  level: LevelIndex;
  /** The easiest level of this round, which is the one it is paid by. */
  payLevel: LevelIndex;
  /** Steps that everything stands still after a hit. */
  hitStop = 0;
  /** Below 1 is slow motion. */
  slow = 1;
  shake = 0;
  combo = 0;
  comboTimer = 0;
  stats = noStats();
  robot: Robot;
  /** Seconds since the game began. */
  clock = 0;

  fighterId: FighterId;
  view!: FighterView;

  private readonly room = buildRoom();
  private readonly camera: FollowCamera;
  private readonly floor: FloorEffects;
  private readonly trails: SwingTrails;
  private readonly views = new Map<FighterId, FighterView>();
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
    this.fighterId = save.fighter;
    this.level = this.payLevel = save.level;

    this.stage = new Stage(container);
    const { scene } = this.stage;
    scene.add(this.room);
    this.crowd = new Crowd(this.room, this.random);
    this.robots = FOES.map((foe) => new RobotRig(foe));
    scene.add(...this.robots.map((rig) => rig.group));
    this.particles = new Particles(scene, this.random);
    this.input = new Input(this.showPressed);
    this.player = new Player(this);
    this.shots = new Shots(this);
    this.shop = new Shop(this);
    this.gearView = new GearView(this);
    this.camera = new FollowCamera(this);
    this.floor = new FloorEffects(this);
    this.trails = new SwingTrails(this);
    this.robot = new Robot(this, this.robots[0]);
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
    const onProgress = (progress: number) => this.ui.set({ progress });
    try {
      await this.load(this.fighterId, onProgress);
    } catch (error) {
      if (this.stopping.signal.aborted || this.fighterId === "kid") throw error;
      await this.load("kid", onProgress);
      this.fighterId = "kid";
    }
    this.enter(this.fighterId);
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
    this.sound.dispose();
    this.stage.dispose();
  }

  /* ---------------- fighters ---------------- */

  get fighter(): Fighter {
    return FIGHTERS[this.fighterId];
  }

  get playerRoot() {
    return this.view.model.root;
  }

  private async load(id: FighterId, onProgress: (percent: number) => void) {
    const { signal } = this.stopping;
    const model = await loadFighter(id, this.stage.scene, this, onProgress, signal);
    this.views.set(id, new FighterView(this, model));
  }

  /** He is jumping, hitting out or celebrating. */
  get lively() {
    const { y, state } = this.player;
    return y > 0.01 || state === "attack" || state === "win";
  }

  /** Puts a loaded fighter on the mat. */
  private enter(id: FighterId) {
    if (this.view) {
      this.view.model.root.visible = false;
      this.view.model.wardrobe.takeOff();
    }
    this.fighterId = id;
    this.view = this.views.get(id)!;
    const { root, bones } = this.view.model;
    root.visible = true;
    this.gearView.attachTo(bones.RightHand, this.fighter.grip);
    this.room.scale.setScalar(this.fighter.roomScale);
    this.player.hand = "bare";
    this.wearOwnClothes();
    this.stage.canvas.setAttribute(
      "aria-label",
      `The playroom, with ${this.fighter.description} and a toy robot facing each other on a play mat`,
    );
  }

  /** The other fighter is loaded the first time he is chosen. */
  async pickFighter(id: FighterId) {
    const busy = this.ui.get().fetching;
    if (id === this.fighterId || (busy && !("failed" in busy))) return;
    if (!this.views.has(id)) {
      const onProgress = (percent: number) => this.ui.set({ fetching: { fighter: id, percent } });
      onProgress(0);
      try {
        await this.load(id, onProgress);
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
    this.enter(id);
    this.showTitle();
  }

  dress(outfit: OutfitId) {
    this.view.model.wardrobe.wear(outfit);
  }

  /** What he wears when he isn't trying something on. */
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
    this.level = level;
    this.keep({ ...this.save, level });
    if (this.practice || !["fight", "intro"].includes(this.phase)) return;
    this.robot.setLevel();
    if (level < this.payLevel) this.payLevel = level;
  }

  /* ---------------- phases and menus ---------------- */

  setPhase(phase: Phase, phaseFrame = 0) {
    this.phase = phase;
    this.phaseFrame = phaseFrame;
  }

  /** Nothing in the air, on the floor or over their heads. */
  clearMat() {
    this.waves.length = 0;
    this.shots.clear();
    this.combo = 0;
    this.hitStop = 0;
    this.slow = 1;
    this.showBanner("", 0);
    this.say("", 0);
  }

  /** Both on their marks. `trying` is gear he doesn't have to own, to try it out. */
  setUpRound(
    round: number,
    { practice = false, trying }: { practice?: boolean; trying?: GearId } = {},
  ) {
    const { player, input } = this;
    this.round = round;
    this.practice = practice;
    this.payLevel = this.level;
    this.stats.roundCombo = 0;
    this.stats.guarded = 0;
    this.clearMat();
    this.habits.forget();
    input.forget();
    input.letGo();

    for (const rig of this.robots) rig.group.visible = false;
    this.robot = new Robot(this, this.robots[round]);
    this.robot.rig.group.visible = true;
    this.robot.x = this.robot.previousX = 0.62;

    player.reset(-0.62);
    player.ammo = fullAmmo();
    player.refill = noRefill();
    player.wanted = null;
    player.gearOut = 0;
    player.bag = ["bare", ...this.save.kit[this.fighterId].carries];
    if (trying && !player.bag.includes(trying)) player.bag.push(trying);
    if (trying) player.hand = trying;
    else if (player.hand === "bare" || !player.bag.includes(player.hand)) {
      player.hand = player.bag[1] ?? "bare";
    }

    this.ui.set({
      inRound: true,
      roundLabel: practice ? "Practice" : `Fight ${round + 1} of 3`,
      foeName: this.robot.foe.name,
    });
  }

  showTitle = () => {
    this.shop.forgetWhereFrom();
    this.paused = false;
    this.setPhase("title");
    this.wearOwnClothes();
    this.setUpRound(0);
    this.ui.set({ menu: { kind: "title" }, inRound: false });
  };

  /** Starts a round. The first one also starts a new run over all three robots. */
  fight = (round: number) => {
    if (round === 0) {
      this.stats = noStats();
      this.player.honey = 0;
    }
    this.setUpRound(round);
    this.ui.set({ menu: null });
    this.setPhase("intro");
    this.player.go("bow");
    this.showBanner(this.robot.foe.name, 70);
  };

  /** The same robot again, without the bow. */
  tryAgain = () => {
    this.setUpRound(this.round);
    this.ui.set({ menu: null });
    this.setPhase("intro", 40);
    this.showBanner(this.robot.foe.name, 40);
  };

  /** Practice against a robot who only stands there. */
  train = (trying?: GearId) => {
    this.fromShop = this.phase === "shop";
    this.shop.stopShowing();
    this.wearOwnClothes();
    this.stats = noStats();
    this.setUpRound(0, { practice: true, trying });
    this.player.honey = 100;
    this.ui.set({ menu: null });
    this.setPhase("fight");
    this.showBanner(gearIn(trying ?? "bare")?.name ?? "Try your moves", 70);
  };
  private fromShop = false;

  pause = (paused = true) => {
    if (paused === this.paused || !["fight", "intro"].includes(this.phase)) return;
    this.paused = paused;
    if (paused) this.input.letGo();
    this.ui.set({ menu: paused ? { kind: "paused", practice: this.practice } : null });
  };

  /** From the pause menu: back to where he came from. */
  quit = () => {
    this.paused = false;
    if (this.practice && this.fromShop) this.shop.open();
    else this.showTitle();
  };

  /** Called when either of them has no wind left. */
  finishRound(won: boolean) {
    if (this.phase !== "fight") return;
    this.setPhase(won ? "ko" : "lost");
    this.slow = this.calm ? 1 : 0.32;
    this.hitStop = this.calm ? 6 : 16;
    this.showBanner(won ? "Wound down!" : "Out of puff!", 110);
    this.sound.play(won ? "down" : "lose");
    if (won) this.crowd.cheer(1);
    this.waves.length = 0;
  }

  /** Tells the camera which menu to keep clear of. */
  watchMenu(element: HTMLElement | null) {
    this.menuElement = element;
  }

  /* ---------------- words on screen ---------------- */

  /** The big words in the middle. */
  showBanner(text: string, steps = 60) {
    this.ui.set({ banner: { text, id: this.ui.get().banner.id + 1 } });
    this.bannerTimer = steps;
  }

  /** The small words at the side. */
  say(text: string, steps = this.practice ? 80 : 60) {
    this.ui.set({ callout: text });
    this.calloutTimer = steps;
  }

  /** @param steps how long he has to land the next hit */
  addToCombo(steps: number) {
    this.combo++;
    this.comboTimer = steps;
    this.stats.bestCombo = Math.max(this.stats.bestCombo, this.combo);
    this.stats.roundCombo = Math.max(this.stats.roundCombo, this.combo);
  }

  shakeBy(amount: number) {
    this.shake = Math.max(this.shake, amount);
  }

  /* ---------------- controls ---------------- */

  private get playing() {
    return !this.paused && (this.phase === "intro" || this.phase === "fight");
  }

  press = (action: Action, source: string) => {
    this.sound.wake();
    this.input.press(action, source);
    const { player } = this;
    const attack = action === "punch" || action === "kick";
    if (attack && player.state === "attack" && player.queue.length < 2) player.queue.push(action);
  };

  release = (action: Action, source: string) => this.input.release(action, source);

  swapTo = (hand?: Hand) => {
    this.sound.wake();
    this.player.swapTo(hand);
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
      if (place === undefined) {
        this.swapTo();
        this.showPressed("swap", true);
      } else if (this.player.bag[place]) this.swapTo(this.player.bag[place]);
    },
    swapReleased: () => this.showPressed("swap", false),
    toggleSound: this.toggleSound,
    escape: () => (this.phase === "shop" ? this.shop.leave() : this.pause(!this.paused)),
    leave: (hidden: boolean) => {
      if (this.phase === "fight" && (hidden || !this.practice)) this.pause();
      else if (!hidden) this.input.letGo();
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
    if (!this.paused) this.catchUp(seconds);
    this.draw(this.paused ? 0 : seconds);
    this.sound.playMusic();
    this.stage.adaptTo(seconds);
  };

  /** Runs the fight in even steps, however fast the screen is. */
  private catchUp(seconds: number) {
    this.behind += seconds * this.slow;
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
    this.phaseFrame++;
    this.particles.step();
    if (this.bannerTimer > 0 && --this.bannerTimer === 0) this.showBanner("", 0);
    if (this.calloutTimer > 0 && --this.calloutTimer === 0) this.ui.set({ callout: "" });
    this.crowd.step();
    if (this.shake > 0) this.shake *= 0.86;
    if (this.hitStop > 0) {
      this.hitStop--;
      return;
    }
    this.input.step();
    if (this.comboTimer > 0 && --this.comboTimer === 0) this.combo = 0;

    const { player, robot } = this;
    player.update();
    robot.update();
    this.shots.step();
    this.keepApart();
    this.stepWaves();
    robot.updatePose(this.phaseFrame * FRAME);
    robot.strides += (robot.vx * robot.facing * FRAME) / 0.24;
    if (player.state === "walk") {
      player.strides += (player.vx * player.facing * FRAME) / this.fighter.stride;
    }
    if (this.phase === "fight") this.stats.steps++;
    this.habits.cool();
    stepPhase(this);
  }

  /** Keeps them out of each other, on the mat, and close enough for the camera. */
  private keepApart() {
    const { player, robot, fighter } = this;
    if (robot.state !== "off") {
      const needed = fighter.bodyWidth + robot.halfWidth;
      const apart = robot.x - player.x;
      const jumpsOver = player.y > robot.y + robot.height - 0.16;
      const solid = !["air", "down", "bubble"].includes(robot.state) && robot.y < 0.45;
      if (solid && !jumpsOver && Math.abs(apart) < needed) {
        const overlap = (needed - Math.abs(apart)) * (Math.sign(apart) || player.facing);
        const robotMoves = robot.state === "attack" && robot.attack!.heavy ? 0.15 : 0.5;
        player.x -= overlap * (1 - robotMoves);
        robot.x += overlap * robotMoves;
      }
      const gap = robot.x - player.x;
      const most = this.stage.camera.aspect < 0.75 ? APART_UPRIGHT : APART;
      if (Math.abs(gap) > most) {
        const excess = (Math.abs(gap) - most) * Math.sign(gap);
        if (player.vx * gap < 0) player.x += excess;
        else robot.x -= excess;
      }
    }
    player.x = clamp(player.x, -MAT_EDGE, MAT_EDGE);
    robot.x = clamp(robot.x, -MAT_EDGE, MAT_EDGE);
  }

  private stepWaves() {
    const { waves, player, particles } = this;
    for (let i = waves.length - 1; i >= 0; i--) {
      const wave = waves[i];
      wave.age++;
      wave.x += wave.direction * 1.75 * FRAME;
      if (wave.age % 4 === 0) {
        particles.emit(particles.pictures.cloud, {
          x: wave.x,
          y: 0.04,
          z: 0.1,
          vy: 0.3,
          from: 0.06,
          to: 0.14,
          life: 16,
          tint: "#ffe7b0",
        });
      }
      if (!wave.hit && Math.abs(wave.x - player.x) < 0.14 && player.y < 0.11) {
        wave.hit = true;
        player.hurt(WAVE, { x: wave.x - wave.direction * 0.3, vx: 0 }, true);
      }
      if (wave.age > 58 || Math.abs(wave.x) > MAT_EDGE + 0.35) waves.splice(i, 1);
    }
  }

  /* ---------------- drawing ---------------- */

  /** What his face says. */
  get look() {
    return lookFor(this);
  }

  /** @param seconds since the last picture; 0 while paused */
  draw(seconds: number) {
    this.clock += seconds;
    const { player, view, alpha } = this;
    view.update(seconds, alpha);
    this.gearView.update(seconds, alpha);
    view.model.wardrobe.update(seconds, player.facing, view.model.root.position.x);
    this.trails.update(seconds);
    this.sprinkleStars();
    this.floor.drawPlayerShadows();
    this.drawRobot();
    this.floor.drawRobotShadows();
    this.puffSmoke();
    this.floor.drawWave();
    this.crowd.draw(this.clock);
    this.camera.update(seconds);
    this.report();
    this.rollCredits();
    this.stage.render();
  }

  /** Stars fly round him during the super move. */
  private sprinkleStars() {
    const { player, particles, random } = this;
    if (player.state !== "attack" || !player.move!.super || this.hitStop > 0) return;
    if (player.frame <= 14 || player.frame >= 62 || random.next() >= 0.6) return;
    particles.emit(particles.pictures.star, {
      x: player.x + (random.next() - 0.5) * 0.7,
      y: 0.15 + random.next() * 0.6,
      z: 0.1 + random.next() * 0.25,
      vy: 0.5,
      from: 0.07,
      to: 0.02,
      life: 18,
      spin: 6,
    });
  }

  private drawRobot() {
    const { robot, alpha } = this;
    const { group } = robot.rig;
    const scale = robot.foe.scale ?? 1;
    group.position.set(
      lerp(robot.previousX, robot.x, alpha),
      lerp(robot.previousY, robot.y, alpha),
      0,
    );
    group.scale.set(scale * robot.facing, scale, scale);
    robot.colour();
    group.updateMatrixWorld(true);
  }

  /** Big Clunk's chimney smokes, and more so when he is angry. */
  private puffSmoke() {
    const { robot, particles } = this;
    const { chimney, group, body } = robot.rig;
    if (!chimney || !group.visible || this.paused || robot.hp <= 0) return;
    if (Math.random() >= (robot.angry ? 0.16 : 0.05)) return;
    spot.copy(chimney).applyMatrix4(body.matrixWorld);
    particles.emit(particles.pictures.cloud, {
      x: spot.x,
      y: spot.y,
      z: spot.z,
      vy: 0.3,
      vx: -0.05 * robot.facing,
      from: 0.04,
      to: 0.13,
      life: 36,
      tint: robot.angry ? "#ffd9c9" : "#ffffff",
    });
  }

  /** Tells the interface how the round is going. */
  private report() {
    const { ui, player, robot } = this;
    if (!ui.get().inRound) return;
    const { ammo } = ui.get();
    const ammoChanged = Object.entries(player.ammo).some(([id, n]) => ammo[id as GearId] !== n);
    ui.set({
      hp: player.hp,
      honey: Math.round(player.honey),
      foeHp: robot.hp / robot.maxHp,
      mood: MOODS[this.look] ?? "calm",
      foeFace: `${robot.foe.kind} ${robot.rig.face.shown}`,
      bag: player.bag,
      hand: player.wanted ?? player.hand,
      ammo: ammoChanged ? { ...player.ammo } : ammo,
    });
    if (this.calloutTimer > 0 || (this.practice && this.combo <= 1)) return;
    ui.set({ callout: this.combo > 1 ? `${this.combo} hits` : "" });
  }

  /** Lets the number in the purse run towards what he really has. */
  private rollCredits() {
    const { shownCredits: shown, save } = this.ui.get();
    const credits = creditsOf(save);
    if (shown === credits) return;
    const gap = credits - shown;
    const step = Math.max(1, Math.ceil(Math.abs(gap) / 14));
    const next = this.calm || Math.abs(gap) <= step ? credits : shown + Math.sign(gap) * step;
    this.ui.set({ shownCredits: next });
    if (gap > 0 && this.phaseFrame % 5 === 0) this.sound.play("tick");
  }

  /** The robot's face, for the corner of the screen. */
  paintFoePortrait(canvas: HTMLCanvasElement) {
    const g = canvas.getContext("2d")!;
    const { foe, rig } = this.robot;
    g.fillStyle = foe.paint;
    g.fillRect(0, 0, 108, 108);
    g.drawImage(rig.face.canvas, 8, 24, 92, 60);
  }

  /** Sends the comic words to the graphics card now, so the first hit doesn't stutter. */
  private uploadWords() {
    const words = new Set(["POW!", "BOP!", "WHAM!", "BONK!", "POP!", "FOOMP!"]);
    for (const { word } of Object.values(MOVES)) if (typeof word === "string") words.add(word);
    for (const word of words) this.stage.renderer.initTexture(this.particles.word(word));
  }
}

const spot = vec();
