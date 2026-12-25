import { FOES } from "./data/foes";
import { LEVELS } from "./data/levels";
import type { Game } from "./game";
import { clamp } from "./math";
import { bestTime } from "./save";
import type { Menu, Receipt } from "./ui-state";

/* What you see and get at the end of a round. How the fight itself ends is up to the match. */

/** Credits for beating the first, second and third robot. */
const WAGE = [60, 90, 130];
/** Credits for a match against a friend: won, and lost. */
const TOY_FIGHT_WAGE = [80, 40];
const CONFETTI = ["#ffcf24", "#ff4d3d", "#fff4df", "#3d5cff", "#25c685"];

/** Runs after every step of the fight. */
export function celebrate(game: Game) {
  switch (game.match.phase) {
    case "ko":
      celebrateRobot(game);
      break;
    case "point":
      celebrateRound(game);
      break;
    case "lost":
      showStars(game);
  }
}

function celebrateRobot(game: Game) {
  const { match, particles, random, crowd, mirror } = game;
  const frame = match.phaseFrame;
  const robot = match.robot!;
  if (frame > 26 && frame % 9 === 0 && frame < 150) {
    particles.emit(particles.pictures.cloud, {
      x: (robot.x + (random.next() - 0.5) * 0.2) * mirror,
      y: 0.16,
      vy: 0.35,
      from: 0.05,
      to: 0.2,
      life: 40,
      tint: "#cfd6e2",
    });
  }
  if (frame === 62) {
    game.sound.play("win");
    crowd.cheer(1);
  }
  if (frame > 60 && frame % 34 === 0) crowd.cheer(0.8);
  if (frame === 128) {
    const receipt = earn(game, true);
    if (match.mode === "solo") game.ui.set({ menu: victoryMenu(game, receipt) });
  }
  if (match.round === FOES.length - 1 && frame > 64 && frame < 900) dropConfetti(game);
}

function celebrateRound(game: Game) {
  const { match, crowd } = game;
  const frame = match.phaseFrame;
  if (frame > 60 && frame % 34 === 0) crowd.cheer(0.8);
  if (match.champion !== null && frame > 64) dropConfetti(game);
}

function dropConfetti({ match, calm, particles, random, stage }: Game) {
  if (match.phaseFrame % 3 || calm) return;
  particles.emit(particles.pictures.chip, {
    x: stage.camera.position.x + (random.next() - 0.5) * 2.6,
    y: 1.55,
    z: 0.3 + random.next() * 0.4,
    vy: -0.55 - random.next() * 0.3,
    spin: (random.next() - 0.5) * 12,
    angle: random.next() * 6,
    from: 0.045,
    to: 0.045,
    sways: true,
    life: 150,
    tint: random.pick(CONFETTI),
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

/** Stars over whoever sits on the mat. */
function showStars(game: Game) {
  const { match, particles, random, mirror } = game;
  const frame = match.phaseFrame;
  if (frame > 50 && frame % 22 === 0) {
    for (const player of match.players) {
      if (player.state !== "sit") continue;
      particles.emit(particles.pictures.star, {
        x: (player.x - player.facing * 0.07 + (random.next() - 0.5) * 0.26) * mirror,
        y: 0.6,
        vy: 0.18,
        from: 0.08,
        to: 0.04,
        life: 34,
        spin: 3,
      });
    }
  }
  if (frame !== 120) return;
  const receipt = earn(game, false);
  const { name, tip } = match.robot!.foe;
  if (match.mode === "solo") game.ui.set({ menu: { kind: "lost", foe: name, tip, receipt } });
}

/** Pays you for the round, and says what for. */
function earn(game: Game, won: boolean): Receipt {
  const { player, match } = game;
  const robot = match.robot!;
  const level = LEVELS[match.payLevel];
  const parts: [label: string, credits: number][] = [];
  if (won) {
    const health = Math.round(player.hp * 0.4);
    const combo = clamp((player.roundCombo - 2) * 3, 0, 30);
    parts.push(["Win", WAGE[match.round]]);
    if (health) parts.push(["Health left", health]);
    if (combo) parts.push([`Best combo, ${player.roundCombo} hits`, combo]);
  } else {
    parts.push(["Good try", 10 + Math.round(25 * (1 - robot.hp / robot.maxHp))]);
  }
  const sum = parts.reduce((total, [, credits]) => total + credits, 0);
  const total = Math.max(1, Math.round(sum * level.pay));
  const rows = parts.map(([label, credits]) => ({ label, value: `+ ${credits}` }));
  if (level.pay !== 1) rows.push({ label: `${level.name} difficulty`, value: `× ${level.pay}` });
  pay(game, total);
  return { rows, total };
}

/** Pays you for a match against a friend. */
export function payToyFight(game: Game, won: boolean): Receipt {
  const total = TOY_FIGHT_WAGE[won ? 0 : 1];
  pay(game, total);
  return { rows: [], total };
}

/** Puts credits in the purse, with a handful of coins to show for it. */
function pay(game: Game, total: number) {
  const { actors, random, particles } = game;
  const { x } = actors[0].root.position;
  game.keep({ ...game.save, earned: game.save.earned + total });
  game.sound.play("coin");
  const coins = Math.min(16, Math.trunc(4 + total / 12));
  for (let i = 0; i < coins; i++) {
    particles.emit(particles.pictures.coin, {
      x: x + (random.next() - 0.5) * 0.25,
      y: 0.55 + random.next() * 0.2,
      vx: (random.next() - 0.5) * 1.6,
      vy: 1.4 + random.next() * 1.3,
      gravity: 5,
      spin: (random.next() - 0.5) * 8,
      from: 0.075,
      to: 0.075,
      life: Math.trunc(50 + random.next() * 20),
      bounces: true,
    });
  }
}
