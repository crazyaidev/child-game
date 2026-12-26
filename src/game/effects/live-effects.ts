import type { Game } from "../game";
import type { Effects } from "../sim/effects";
import type { SoundId } from "../sound";
import type { Tone } from "../types";
import { IMPACTS, type ImpactId } from "./impacts";
import type { ParticleOptions } from "./particles";
import type { PictureId } from "./pictures";

/** Shows and plays what a fight asks for. The second player sees everything mirrored, so what flies sideways turns round. */
export class LiveEffects implements Effects {
  constructor(private readonly game: Game) {}

  sound(id: SoundId) {
    this.game.sound.play(id);
  }

  burst(x: number, y: number, count: number, big?: boolean) {
    this.game.particles.burst(x * this.game.mirror, y, count, big);
  }

  dust(x: number, count?: number, speed?: number) {
    // there is none on a lake
    if (this.game.moon?.darkness) return;
    this.game.particles.dust(x * this.game.mirror, count, speed);
  }

  splinters(x: number, y: number, count: number) {
    this.game.particles.splinters(x * this.game.mirror, y, count);
  }

  impact(id: ImpactId, x: number, y: number, count: number, tint?: string) {
    const { particles, random, mirror } = this.game;
    IMPACTS[id](particles, random, x * mirror, y, count, tint);
  }

  emit(picture: PictureId, options: ParticleOptions) {
    const { particles } = this.game;
    particles.emit(particles.pictures[picture], this.turned(options));
  }

  private turned({ x = 0, vx = 0, ...options }: ParticleOptions): ParticleOptions {
    const { mirror } = this.game;
    return { ...options, x: x * mirror, vx: vx * mirror };
  }

  shake(amount: number) {
    this.game.shake = Math.max(this.game.shake, amount);
  }

  stir(force: number) {
    this.game.scenery.stir(force);
  }

  say(text: string, to: number, steps?: number) {
    if (to === this.game.you) this.game.say(text, steps);
  }

  announce(text: string, tone?: Tone, steps?: number) {
    this.game.announce(text, tone, steps);
  }

  spotlight(player: number, name: string) {
    this.game.spotlight(player, name);
  }

  moved() {
    this.game.poseRobot();
  }
}
