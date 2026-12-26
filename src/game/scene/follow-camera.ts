import type { Game } from "../game";
import { clamp, lerp, PI } from "../math";

interface Shot {
  x: number;
  y: number;
  distance: number;
  /** How many metres have to fit next to a menu. */
  width: number;
  /** How much higher the camera is than what it looks at, in metres. */
  raised?: number;
}

const RAISED = 0.13;

/** Keeps everybody in the picture, and clear of an open menu. */
export class FollowCamera {
  private x = 0;
  private y = 0.52;
  private distance = 3;
  private raised = RAISED;
  /** How far the picture is slid away from a menu, in pixels. */
  private slideX = 0;
  private slideY = 0;
  private started = false;

  constructor(private readonly game: Game) {}

  /** The next picture shows the new place at once, without gliding there. */
  jump() {
    this.started = false;
  }

  /** @param seconds real time, so it also moves while the fight is paused */
  update(seconds: number) {
    const { game } = this;
    const { stage, match, phase, clock, calm } = game;
    const { camera, canvas } = stage;
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    const shot = this.frame();
    const justOver = phase === "ko" || phase === "point";
    if (justOver && match.phaseFrame <= 64 && match.phaseFrame > 0 && !calm) {
      shot.distance *= 0.84;
    }
    const slide = this.makeRoomForMenu(shot, width, height);

    const airborne = [...match.players, match.robot].some((body) => body && body.y > 0.02);
    const speed = game.moon?.view?.speed ?? (game.spot.on ? 15 : justOver ? 5 : airborne ? 11 : 7);
    const share = this.started ? 1 - Math.exp(-seconds * speed) : 1;
    this.started = true;
    this.distance = lerp(this.distance, shot.distance, share);
    this.x = lerp(this.x, shot.x, share);
    this.y = lerp(this.y, shot.y, share);
    this.raised = lerp(this.raised, shot.raised ?? RAISED, share);
    this.slideX = lerp(this.slideX, slide.x, share);
    this.slideY = lerp(this.slideY, slide.y, share);
    stage.hazeFor(this.distance);

    const shake = calm ? 0 : game.shake * 0.0018;
    const still = phase === "title" || phase === "select";
    const sway = still && !calm ? 0.09 * Math.sin(clock * 0.34) : 0;
    camera.position.set(
      this.x + sway + (Math.random() - 0.5) * shake * 2,
      this.y + this.raised,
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

  /** One fighter from head to foot. `room` is what is left free above and below, compared with his height. */
  private portrait(x: number, high: number, room = 1.36, width = 1): Shot {
    const { tall, wide } = this.view;
    return {
      x,
      y: high * 0.52,
      distance: Math.max((high * room) / (2 * tall), width / (2 * wide)),
      width: 1.05,
    };
  }

  private frame(): Shot {
    const { game } = this;
    const { match, phase, actors, spot, calm } = game;
    const { aspect } = game.stage.camera;
    const { tall, wide } = this.view;
    const dream = game.moon?.view;
    if (dream) {
      const { x, y, wide: width, high } = dream;
      const distance = Math.max(high / (2 * tall), width / (2 * wide));
      return { x, y, distance, width, raised: 0.02 };
    }
    const [you] = actors;
    const { x } = you.root.position;
    const high = you.player.fighter.tall[0];
    if (phase === "shop") return this.portrait(x + 0.03, high, 1.3);
    if (phase === "select") {
      const up = you.player.y;
      const shot = this.portrait(x, high, 1.5 + up * 0.5, 1.3);
      return { ...shot, y: shot.y + up * 0.4, width: 1.5 };
    }
    if (match.mode === "solo") {
      if (phase === "title") return this.portrait(x, high, 1.34);
      if (phase === "ko" && match.phaseFrame > 70) return this.portrait(x, high, 1.3);
      if (phase === "lost" && match.phaseFrame > 60) {
        const at = match.players[0].x - you.facing * 0.2;
        return { ...this.portrait(at, high, 1.05, 1.3), y: 0.34 };
      }
    }
    if (phase === "point" && match.phaseFrame > 70 && match.roundWinner !== null) {
      const winner = actors.find((actor) => actor!.player.index === match.roundWinner)!;
      return this.portrait(winner.root.position.x, winner.player.fighter.tall[0], 1.34);
    }
    if (phase === "over" && match.champion !== null) {
      const winner = actors.find((actor) => actor!.player.index === match.champion)!;
      return this.portrait(winner.root.position.x, winner.player.fighter.tall[0], 1.3);
    }
    // during a super move, only whoever does it counts
    const star = spot.on;
    if (star && !calm) {
      const { facing, root, player } = star;
      const close = this.portrait(
        root.position.x + facing * 0.16,
        player.fighter.tall[0],
        1.12,
        1.2,
      );
      return { ...close, y: close.y + 0.05 };
    }

    const everybody = actors.filter((actor) => actor?.root.visible).map((a) => a!.root.position.x);
    if (match.robot) everybody.push(game.robotView.rig.group.position.x);
    const upright = aspect < 0.75;
    const margin = upright ? 0.34 : 0.5;
    const left = Math.min(...everybody) - margin;
    const right = Math.max(...everybody) + margin;
    const { robot, players } = match;
    const up = Math.max(
      ...players.map(({ y }) => y),
      !robot || robot.state === "off" ? 0 : robot.y * 0.8,
    );
    const tallest = Math.max(
      ...players.map(({ fighter }) => fighter.tall[0]),
      robot ? robot.foe.height * 1.04 : 0.7,
    );
    const needed = Math.max((right - left) / (2 * wide), (tallest * 1.5 + 0.5 * up) / (2 * tall));
    const distance = clamp(needed, 2.5, 9.5);
    return {
      x: (left + right) / 2,
      y: tallest * 0.58 + 0.018 * Math.min(distance - 2.5, 4) + 0.42 * up,
      distance,
      width: right - left,
    };
  }

  /** Moves back, and says how far to slide the picture, so the fighters stay clear of the menu and the banners. */
  private makeRoomForMenu(shot: Shot, width: number, height: number) {
    const { game } = this;
    const menu = game.menuElement?.getBoundingClientRect();
    const banners = game.bannersElement?.getBoundingClientRect();
    const beside = !!menu?.width && menu.right < width * 0.66;
    // a menu that covers nearly everything doesn't have to be kept clear of
    const covers = !beside && !!menu && menu.height > height * 0.68;
    const left = beside ? menu.right + 24 : 0;
    const below = menu?.width && !beside && !covers ? height - menu.top + 18 : 0;
    const above = banners?.height ? banners.bottom : 0;
    const { tall, wide } = this.view;
    if (left) {
      shot.distance = Math.max(shot.distance, shot.width / (2 * wide * (1 - left / width)));
    }
    if (above || below) {
      const free = 1 - (above + below) / height;
      const highest = Math.max(...game.match.players.map(({ fighter }) => fighter.tall[0]));
      shot.distance = Math.max(shot.distance, (highest * 1.16) / (2 * tall * free));
    }
    return { x: left / 2, y: (below - above) / 2 };
  }
}
