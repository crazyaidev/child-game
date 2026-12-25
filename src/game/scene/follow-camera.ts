import type { Game } from "../game";
import { clamp, lerp, PI } from "../math";

interface Shot {
  x: number;
  y: number;
  distance: number;
}

/** Keeps everybody in the picture, and clear of an open menu. */
export class FollowCamera {
  private x = 0;
  private y = 0.44;
  private distance = 2.6;
  /** How far the picture is slid away from a menu, in pixels. */
  private slideX = 0;
  private slideY = 0;
  private started = false;

  constructor(private readonly game: Game) {}

  /** @param seconds real time, so it also moves while the fight is paused */
  update(seconds: number) {
    const { game } = this;
    const { camera, canvas, fog } = game.stage;
    const { match, phase, clock, calm } = game;
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    const shot = this.frame();
    const justOver = phase === "ko" || phase === "point";
    if (justOver && match.phaseFrame <= 70 && match.phaseFrame > 0 && !calm) {
      shot.distance *= 0.86;
    }
    const slide = this.makeRoomForMenu(shot, width, height);

    const airborne = [...match.players, match.robot].some((body) => body && body.y > 0.02);
    const speed = justOver ? 5 : airborne ? 11 : 7;
    const share = this.started ? 1 - Math.exp(-seconds * speed) : 1;
    this.started = true;
    fog.near = this.distance + 0.35;
    fog.far = this.distance + 8.5;
    this.distance = lerp(this.distance, shot.distance, share);
    this.x = lerp(this.x, shot.x, share);
    this.y = lerp(this.y, shot.y, share);
    this.slideX = lerp(this.slideX, slide.x, share);
    this.slideY = lerp(this.slideY, slide.y, share);

    const shake = calm ? 0 : game.shake * 0.0016;
    const sway = phase === "title" && !calm ? 0.1 * Math.sin(clock * 0.4) : 0;
    camera.position.set(
      this.x + sway + (Math.random() - 0.5) * shake * 2,
      this.y + 0.17,
      this.distance,
    );
    camera.lookAt(this.x, this.y + (Math.random() - 0.5) * shake * 2, 0);
    camera.setViewOffset(width, height, -this.slideX, this.slideY, width, height);
  }

  /** Half the height, and half the width, that fit in the picture one metre away. */
  private get view() {
    const { camera } = this.game.stage;
    const tall = Math.tan((camera.fov * PI) / 360);
    return { tall, wide: tall * camera.aspect };
  }

  /** Close to somebody who has just won, or lost. */
  private closeUp(x: number, headroom: number, cheering: boolean): Shot {
    const { tall, wide } = this.view;
    const more = headroom - 1;
    return {
      x,
      y: cheering ? 0.42 + 0.45 * more : 0.36,
      distance: Math.max((1.12 * (1 + 0.35 * more)) / (2 * tall), 0.95 / (2 * wide)),
    };
  }

  private frame(): Shot {
    const { game } = this;
    const { match, phase, actors, headroom } = game;
    const { aspect } = game.stage.camera;
    const { tall, wide } = this.view;
    const [you] = actors;
    const { x } = you.root.position;
    if (phase === "shop") {
      return { x: x + 0.03, y: 0.45, distance: Math.max(1.18 / (2 * tall), 1.0 / (2 * wide)) };
    }
    if (match.mode === "solo") {
      if (phase === "ko" && match.phaseFrame > 70) return this.closeUp(x, headroom, true);
      if (phase === "lost" && match.phaseFrame > 60) {
        return this.closeUp(match.players[0].x - you.facing * 0.05, headroom, false);
      }
    }
    if (phase === "point" && match.phaseFrame > 70 && match.roundWinner !== null) {
      const winner = actors.find((actor) => actor!.player.index === match.roundWinner)!;
      return this.closeUp(winner.root.position.x, headroom, true);
    }

    const everybody = actors.filter((actor) => actor?.root.visible).map((a) => a!.root.position.x);
    if (match.robot) everybody.push(game.robotView.rig.group.position.x);
    const upright = aspect < 0.75;
    const title = phase === "title";
    const left = Math.min(...everybody) - (title ? 0.36 : upright ? 0.3 : 0.42);
    const right = Math.max(...everybody) + (title ? 0.4 : upright ? 0.34 : 0.46);
    const { robot, players } = match;
    const up = Math.max(
      ...players.map(({ y }) => y),
      !robot || robot.state === "off" ? 0 : robot.y * 0.8,
    );
    const distance = clamp(
      Math.max((right - left) / (2 * wide), (1.16 + 0.42 * up) / (2 * tall)),
      2.2,
      8.4,
    );
    return {
      x: (left + right) / 2,
      y: 0.455 + 0.02 * Math.min(distance - 2.2, 3) + 0.4 * up,
      distance,
    };
  }

  /** Moves back, and says how far to slide the picture, so the fighters stay visible beside or above a menu. */
  private makeRoomForMenu(shot: Shot, width: number, height: number) {
    const { game } = this;
    const menu = game.menuElement?.getBoundingClientRect();
    if (!menu) return { x: 0, y: 0 };
    const { tall, wide } = this.view;
    if (menu.left + menu.width < width * 0.62) {
      const taken = menu.right + 36;
      const needed = game.phase === "title" ? 1.8 : 1.0;
      shot.distance = Math.max(shot.distance, needed / (2 * wide * (1 - taken / width)));
      return { x: taken / 2, y: 0 };
    }
    const taken = height - menu.top + 26;
    const needed = 1.02 * (game.phase === "ko" ? game.headroom : 1);
    shot.distance = Math.max(shot.distance, needed / (2 * tall * (1 - taken / height)));
    return { x: 0, y: taken / 2 };
  }
}
