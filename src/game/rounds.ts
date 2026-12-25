import { FIGHTERS } from "./data/fighters";
import { FOES } from "./data/foes";
import { LEVELS } from "./data/levels";
import type { Game } from "./game";
import { nextMaster, wageFor } from "./ladder";
import { clamp } from "./math";
import { bestTime, withSeal } from "./save";
import type { Match } from "./sim/match";
import type { MasterId } from "./types";
import type { Menu, Receipt } from "./ui-state";

/* What you see and get at the end of a round. How the fight itself ends is up to the match. */

/** Credits for beating the first, second and third wooden man. */
const WAGE = [60, 90, 130];
/** Credits for a match against a friend: won, and lost. */
const FRIEND_WAGE = [80, 40];
/** Credits for trying, and for the first seal of a master. */
const CONSOLATION = 20;
const FIRST_SEAL = 50;
/** The red paper of firecrackers, with a little gold. */
const SCRAPS = ["#b8392b", "#cf4a36", "#9c2a20", "#d8a03a"];

/** Where a round is. An online match may be a few steps further already. */
type Moment = Pick<Match, "phase" | "phaseFrame">;

/** Runs once for every step of a fight, and returns the credits it pays. */
export function celebrate(game: Game, { phase, phaseFrame }: Moment): number {
  if (phase === "ko") return celebrateRobot(game, phaseFrame);
  if (phase === "lost") return mourn(game, phaseFrame);
  if (phase === "point") announceRound(game, phaseFrame);
  return 0;
}

function celebrateRobot(game: Game, frame: number) {
  const { match, particles, random, mirror } = game;
  const robot = match.robot!;
  if (frame > 26 && frame % 9 === 0 && frame < 110) {
    particles.emit(particles.pictures.cloud, {
      x: (robot.x + (random.next() - 0.5) * 0.3) * mirror,
      y: 0.06,
      vy: 0.25,
      from: 0.06,
      to: 0.28,
      life: 40,
      tint: particles.dustTint,
    });
  }
  if (frame === 62) game.sound.play("win");
  if (match.round === FOES.length - 1 && frame > 64 && frame < 900) lightFirecrackers(game, frame);
  if (frame !== 128) return 0;
  const receipt = payForRobot(game, true);
  if (match.mode === "solo") game.ui.set({ menu: victoryMenu(game, receipt) });
  return receipt.total;
}

/** Between two players, the big words wait until both sides agree on who won. */
function announceRound(game: Game, frame: number) {
  const { match, actors } = game;
  const { roundWinner, champion, ending } = match;
  const winner = actors.find((actor) => actor!.player.index === roundWinner);
  const tone = roundWinner === game.you ? "won" : "lost";
  if (frame === 1) game.announce(ending === "time" ? "Time up" : "K.O.", "go", 66);
  if (frame === 74 && ending === "perfect") game.announce("Perfect", tone, 58);
  if (frame === (ending === "perfect" ? 138 : 74)) {
    if (!winner) game.announce("Draw", "go", 90);
    else game.announce(`${winner.player.fighter.name} wins`, tone, 90);
  }
  if (champion !== null && frame > 64) lightFirecrackers(game, frame);
}

/** Red paper rains down. */
function lightFirecrackers({ calm, particles, random, stage }: Game, frame: number) {
  if (frame % 3 || calm) return;
  particles.emit(particles.pictures.scrap, {
    x: stage.camera.position.x + (random.next() - 0.5) * 3.2,
    y: 1.75,
    z: 0.3 + random.next() * 0.4,
    vy: -0.5 - random.next() * 0.35,
    spin: (random.next() - 0.5) * 12,
    angle: random.next() * 6,
    from: 0.035,
    to: 0.035,
    sways: true,
    life: 170,
    tint: random.pick(SCRAPS),
  });
}

function victoryMenu(game: Game, receipt: Receipt): Menu {
  const { match, player } = game;
  const foe = match.robot!.foe.name;
  const next = FOES[match.round + 1];
  if (next) return { kind: "won", foe, next, receipt };
  const seconds = Math.round(match.steps / 60);
  const { bestCombo } = player;
  return { kind: "champion", seconds, bestSeconds: bestTime(seconds), bestCombo, receipt };
}

function mourn(game: Game, frame: number) {
  const { match } = game;
  if (frame !== 120) return 0;
  const receipt = payForRobot(game, false);
  const { name, tip } = match.robot!.foe;
  if (match.mode === "solo") game.ui.set({ menu: { kind: "lost", foe: name, tip, receipt } });
  return receipt.total;
}

/* ---------------- credits ---------------- */

type Part = [label: string, credits: number];

/** Adds up what a match pays, on the level it was played on. */
function receiptFor(match: Match, parts: Part[]): Receipt {
  const level = LEVELS[match.payLevel];
  const sum = parts.reduce((total, [, credits]) => total + credits, 0);
  const total = Math.max(1, Math.round(sum * level.pay));
  const rows = parts.map(([label, credits]) => ({ label, value: `+ ${credits}` }));
  if (level.pay !== 1) rows.push({ label: `${level.name} difficulty`, value: `× ${level.pay}` });
  return { rows, total };
}

function bonuses({ player }: Game): Part[] {
  const health = Math.round(player.hp * 0.4);
  const combo = clamp((player.bestCombo - 2) * 3, 0, 30);
  const parts: Part[] = [];
  if (health) parts.push(["Health left", health]);
  if (combo) parts.push([`Best combo, ${player.bestCombo} hits`, combo]);
  return parts;
}

/** Pays you for a round against a wooden man, and says what for. */
function payForRobot(game: Game, won: boolean): Receipt {
  const { match } = game;
  const robot = match.robot!;
  const receipt = receiptFor(
    match,
    won
      ? [["Win", WAGE[match.round]], ...bonuses(game)]
      : [["Good try", 10 + Math.round(25 * (1 - robot.hp / robot.maxHp))]],
  );
  pay(game, receipt.total);
  return receipt;
}

/** Pays you for a match against a friend. */
export function payForFriend(game: Game, won: boolean): Receipt {
  const total = FRIEND_WAGE[won ? 0 : 1];
  pay(game, total);
  return { rows: [], total };
}

/** The end of a match against a master: credits, his seal, and what comes next. */
export function settleDuel(game: Game, master: MasterId) {
  const { match, save, you } = game;
  const won = match.champion === you;
  const level = match.payLevel;
  const before = save.seals[master];
  const newSeal = won && (before ?? -1) < level;
  const parts: Part[] = won ? [["Win", wageFor(master)], ...bonuses(game)] : [];
  if (won && before === undefined) parts.push([`The seal of ${FIGHTERS[master].name}`, FIRST_SEAL]);
  if (!won) parts.push(["Good try", CONSOLATION]);
  if (!won && match.wins[you]) parts.push(["A round won", 25]);
  const receipt = receiptFor(match, parts);
  if (newSeal) game.keep(withSeal(save, master, level));
  pay(game, receipt.total);
  game.ui.set({
    menu: {
      kind: "duel",
      won,
      master,
      wins: [match.wins[you], match.wins[1 - you]],
      newSeal,
      next: nextMaster(game.save),
      receipt,
    },
  });
}

/** Puts credits in the purse, with a handful of coins to show for it. */
function pay(game: Game, total: number) {
  const { actors, random, particles } = game;
  const { x } = actors[0].root.position;
  game.keep({ ...game.save, earned: game.save.earned + total });
  game.sound.play("coin");
  const coins = Math.min(12, Math.trunc(3 + total / 16));
  for (let i = 0; i < coins; i++) {
    particles.emit(particles.pictures.coin, {
      x: x + (random.next() - 0.5) * 0.25,
      y: 0.75 + random.next() * 0.2,
      vx: (random.next() - 0.5) * 1.6,
      vy: 1.2 + random.next() * 1.1,
      gravity: 5,
      spin: (random.next() - 0.5) * 8,
      from: 0.055,
      to: 0.055,
      life: Math.trunc(50 + random.next() * 20),
      bounces: true,
    });
  }
}
