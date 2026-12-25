import * as THREE from "three";
import { ease, FRAME, lerp } from "../math";
import type { Random } from "../sim/random";
import { createPictures, type Pictures } from "./pictures";

const COUNT = 120;

interface Particle {
  sprite: THREE.Sprite;
  /** Width of its picture, compared with its height. */
  aspect: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  gravity: number;
  /** Turning speed, and the angle it has now. */
  spin: number;
  angle: number;
  /** Its size at the start and at the end. */
  from: number;
  to: number;
  life: number;
  fullLife: number;
  /** Points where it flies. */
  darts: boolean;
  bounces: boolean;
  sways: boolean;
}

export type ParticleOptions = Partial<Omit<Particle, "sprite" | "aspect" | "fullLife">> & {
  tint?: THREE.ColorRepresentation;
};

const DEFAULTS = {
  x: 0,
  y: 0.4,
  z: 0.24,
  vx: 0,
  vy: 0,
  gravity: 0,
  spin: 0,
  angle: 0,
  from: 0.08,
  to: 0.08,
  life: 30,
  darts: false,
  bounces: false,
  sways: false,
};

/** Sparks, dust, splinters and splashes: pictures that fly about for a moment. */
export class Particles {
  readonly pictures: Pictures = createPictures();
  private readonly pool: Particle[];
  private last = 0;

  constructor(
    scene: THREE.Scene,
    private readonly random: Random,
  ) {
    this.pool = Array.from({ length: COUNT }, () => {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ transparent: true, depthWrite: false }),
      );
      sprite.visible = false;
      scene.add(sprite);
      return { ...DEFAULTS, sprite, aspect: 1, life: 0, fullLife: 0 };
    });
  }

  emit(picture: THREE.Texture, { tint = "#ffffff", ...options }: ParticleOptions) {
    // the next free one, or the oldest nearby when all are busy
    this.last = (this.last + 1) % COUNT;
    for (let i = 0; i < 20 && this.pool[this.last].life > 0; i++) {
      this.last = (this.last + 1) % COUNT;
    }
    const p = Object.assign(this.pool[this.last], DEFAULTS, options);
    p.fullLife = p.life;
    const image = picture.image as HTMLCanvasElement;
    p.aspect = image.width / image.height;
    const { sprite } = p;
    if (p.darts) p.angle = Math.atan2(p.vy, p.vx);
    sprite.material.map = picture;
    sprite.material.color.set(tint);
    sprite.material.needsUpdate = true;
    sprite.material.rotation = p.angle;
    sprite.material.opacity = 1;
    sprite.position.set(p.x, p.y, p.z);
    sprite.scale.set(p.from * p.aspect, p.from, 1);
    sprite.visible = true;
  }

  step() {
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life--;
      if (p.life <= 0) {
        p.sprite.visible = false;
        continue;
      }
      p.x += p.vx * FRAME;
      p.y += p.vy * FRAME;
      p.vy -= p.gravity * FRAME;
      if (p.bounces && p.y < 0.02 && p.vy < 0) {
        p.y = 0.02;
        p.vy *= -0.42;
        p.vx *= 0.6;
        p.spin *= 0.5;
      }
      if (p.sways) p.x += Math.sin(p.life * 0.12 + p.angle) * 0.004;
      if (p.darts) p.angle = Math.atan2(p.vy, p.vx);
      else p.angle += p.spin * FRAME;

      const age = 1 - p.life / p.fullLife;
      const size = lerp(p.from, p.to, ease.out(age));
      p.sprite.position.set(p.x, p.y, p.z);
      p.sprite.scale.set(size * p.aspect, size, 1);
      p.sprite.material.rotation = p.angle;
      p.sprite.material.opacity = Math.min(1, p.life / (p.fullLife * 0.45));
    }
  }

  /* ---------------- ready-made effects ---------------- */

  /** A flare, sparks and a ring where a hit lands. */
  burst(x: number, y: number, count: number, big = false) {
    const { next } = this.random;
    const { flash, spark, ring } = this.pictures;
    const flare = { x, y, z: 0.3, angle: next() * 6 };
    this.emit(flash, { ...flare, from: big ? 0.3 : 0.18, to: big ? 0.6 : 0.32, life: big ? 9 : 7 });
    for (let i = 0; i < count * 1.6; i++) {
      const angle = next() * 6.28;
      const speed = (big ? 1.5 : 1) + next() * (big ? 2.4 : 1.5);
      this.emit(spark, {
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + 0.3,
        gravity: 4,
        darts: true,
        from: big ? 0.028 : 0.02,
        to: 0.006,
        life: Math.trunc(11 + next() * 12),
      });
    }
    if (big) this.emit(ring, { x, y, from: 0.16, to: 0.62, life: 9 });
  }

  dust(x: number, count = 4, speed = 0.5) {
    const { next } = this.random;
    for (let i = 0; i < count; i++) {
      this.emit(this.pictures.cloud, {
        x: x + (next() - 0.5) * 0.12,
        y: 0.03,
        z: 0.05 + next() * 0.12,
        vx: (next() - 0.5) * 2 * speed,
        vy: 0.1 + next() * 0.2,
        gravity: -0.08,
        from: 0.05,
        to: 0.2,
        life: Math.trunc(22 + next() * 14),
        tint: this.dustTint,
      });
    }
  }
  /** What lies on the ground here. */
  dustTint = "#e9e4d8";

  /** Chips of wood, when a wooden man is hit. */
  splinters(x: number, y: number, count: number) {
    const { next } = this.random;
    for (let i = 0; i < count; i++) {
      const size = 0.018 + next() * 0.022;
      this.emit(this.pictures.splinter, {
        x,
        y,
        vx: (next() - 0.5) * 2.6,
        vy: 0.9 + next() * 1.7,
        gravity: 7,
        spin: (next() - 0.5) * 22,
        angle: next() * 6,
        from: size,
        to: size,
        life: 46,
        bounces: true,
      });
    }
  }
}
