import { LEVELS } from "./data/levels";
import type { Game } from "./game";
import { clamp, lerp } from "./math";
import { bestTime } from "./save";
import type { Menu, Receipt } from "./ui-state";

/* What happens when: the bow before a round, the end of it, and what it pays. */

/** Credits for beating the first, second and third robot. */
const WAGE = [60, 90, 130];
const CONFETTI = ["#f5a83f", "#ee6352", "#fff4df", "#2f56b8", "#35a08c"];

/** Moves the current phase along. Runs at the end of every step. */
export function stepPhase(game: Game) {
  switch (game.phase) {
    case "intro":
      stepIntro(game);
      break;
    case "fight":
      // there is always a super move ready in practice
      if (game.practice) game.player.gainHoney(0.5);
      break;
    case "ko":
      stepVictory(game);
      break;
    case "lost":
      stepDefeat(game);
      break;
    case "shop":
      game.shop.step();
      if (game.player.state === "stance" && !game.shots.list.length) {
        game.player.x = lerp(game.player.x, 0, 0.07);
      }
  }
}

function stepIntro(game: Game) {
  const { player, robot, phaseFrame, input } = game;
  const impatient = input.asked.punch > 0 || input.asked.kick > 0;
  if (phaseFrame === 78) game.showBanner("Ready?", 36);
  if (phaseFrame !== 118 && !(impatient && phaseFrame > 20)) return;
  game.setPhase("fight");
  if (player.state === "bow") player.go("stance");
  robot.wait = 50;
  game.showBanner("Fight!", 42);
  game.sound.play("bell");
}

function stepVictory(game: Game) {
  const { player, robot, phaseFrame: frame, particles, random, crowd } = game;
  if (frame === 24) game.slow = 1;
  if (frame > 26 && frame % 9 === 0 && frame < 150) {
    particles.emit(particles.pictures.cloud, {
      x: robot.x + (random.next() - 0.5) * 0.2,
      y: 0.16,
      vy: 0.35,
      from: 0.05,
      to: 0.2,
      life: 40,
      tint: "#cfd6e2",
    });
  }
  if (frame === 62 && player.state !== "win") {
    player.go("win");
    game.sound.play("win");
    crowd.cheer(1);
  }
  if (frame > 60 && frame % 34 === 0) crowd.cheer(0.8);
  if (frame === 128) game.ui.set({ menu: victoryMenu(game, earn(game, true)) });
  if (game.round === 2 && frame > 64 && frame % 3 === 0 && frame < 900 && !game.calm) {
    particles.emit(particles.pictures.chip, {
      x: game.stage.camera.position.x + (random.next() - 0.5) * 2.6,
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
}

function victoryMenu(game: Game, receipt: Receipt): Menu {
  const foe = game.robot.foe.name;
  const next = game.robots[game.round + 1]?.foe;
  if (next) return { kind: "won", foe, next: { name: next.name, tip: next.tip }, receipt };
  const seconds = Math.round(game.stats.steps / 60);
  const { bestCombo } = game.stats;
  return { kind: "champion", seconds, bestSeconds: bestTime(seconds), bestCombo, receipt };
}

function stepDefeat(game: Game) {
  const { player, robot, phaseFrame: frame, particles, random } = game;
  if (frame === 20) game.slow = 1;
  if (frame === 70) robot.go("win");
  if (frame > 50 && frame % 22 === 0 && player.state === "sit") {
    particles.emit(particles.pictures.star, {
      x: player.x - player.facing * 0.07 + (random.next() - 0.5) * 0.26,
      y: 0.6,
      vy: 0.18,
      from: 0.08,
      to: 0.04,
      life: 34,
      spin: 3,
    });
  }
  if (frame !== 120) return;
  const receipt = earn(game, false);
  const { name, tip } = robot.foe;
  game.ui.set({ menu: { kind: "lost", foe: name, tip, receipt } });
}

/** Pays the fighter for the round, and says what for. */
function earn(game: Game, won: boolean): Receipt {
  const { player, robot, random, particles } = game;
  const level = LEVELS[game.payLevel];
  const parts: [label: string, credits: number][] = [];
  if (won) {
    const health = Math.round(player.hp * 0.4);
    const combo = clamp((game.stats.roundCombo - 2) * 3, 0, 30);
    parts.push(["Win", WAGE[game.round]]);
    if (health) parts.push(["Health left", health]);
    if (combo) parts.push([`Best combo, ${game.stats.roundCombo} hits`, combo]);
  } else {
    parts.push(["Good try", 10 + Math.round(25 * (1 - robot.hp / robot.maxHp))]);
  }
  const sum = parts.reduce((total, [, credits]) => total + credits, 0);
  const total = Math.max(1, Math.round(sum * level.pay));
  const rows = parts.map(([label, credits]) => ({ label, value: `+ ${credits}` }));
  if (level.pay !== 1) rows.push({ label: `${level.name} difficulty`, value: `× ${level.pay}` });

  game.keep({ ...game.save, earned: game.save.earned + total });
  game.sound.play("coin");
  const coins = Math.min(16, Math.trunc(4 + total / 12));
  for (let i = 0; i < coins; i++) {
    particles.emit(particles.pictures.coin, {
      x: player.x + (random.next() - 0.5) * 0.25,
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
  return { rows, total };
}
