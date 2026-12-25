import * as THREE from "three";
import { ease, FRAME, lerp } from "../math";
import type { Random } from "../sim/random";
import { createPictures, paintWord, type Pictures } from "./pictures";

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
  /** Springs open, as the comic words do, instead of growing slowly. */
  pops: boolean;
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
  pops: false,
  bounces: false,
  sways: false,
};

/** Stars, dust, nuts, splashes and comic words: pictures that fly about for a moment. */
export class Particles {
  readonly pictures: Pictures = createPictures();
  private readonly pool: Particle[];
  private readonly words = new Map<string, THREE.Texture>();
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
    const size = p.from * (p.pops ? 0.5 : 1);
    sprite.material.map = picture;
    sprite.material.color.set(tint);
    sprite.material.needsUpdate = true;
    sprite.material.rotation = p.angle;
    sprite.material.opacity = 1;
    sprite.position.set(p.x, p.y, p.z);
    sprite.scale.set(size * p.aspect, size, 1);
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
      p.angle += p.spin * FRAME;

      const age = 1 - p.life / p.fullLife;
      const size = p.pops
        ? p.to * (age < 0.12 ? 0.5 + 4.2 * age : 1)
        : lerp(p.from, p.to, ease.out(age));
      p.sprite.position.set(p.x, p.y, p.z);
      p.sprite.scale.set(size * p.aspect, size, 1);
      p.sprite.material.rotation = p.angle;
      p.sprite.material.opacity = Math.min(1, p.life / (p.fullLife * 0.45));
    }
  }

  /* ---------------- ready-made effects ---------------- */

  /** Stars and a ring where a hit lands. */
  burst(x: number, y: number, count: number, big = false) {
    const { next } = this.random;
    for (let i = 0; i < count; i++) {
      const angle = next() * 6.28;
      const speed = 0.6 + next() * (big ? 1.7 : 1);
      this.emit(this.pictures.star, {
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + 0.4,
        gravity: 3.2,
        spin: (next() - 0.5) * 9,
        angle: next() * 6,
        from: big ? 0.125 : 0.085,
        to: 0.02,
        life: Math.trunc(20 + next() * 14),
      });
    }
    this.emit(this.pictures.ring, { x, y, from: 0.07, to: big ? 0.62 : 0.36, life: big ? 14 : 10 });
  }

  dust(x: number, count = 4, speed = 0.5) {
    const { next } = this.random;
    for (let i = 0; i < count; i++) {
      this.emit(this.pictures.cloud, {
        x: x + (next() - 0.5) * 0.1,
        y: 0.03,
        z: 0.05 + next() * 0.12,
        vx: (next() - 0.5) * 2 * speed,
        vy: 0.12 + next() * 0.25,
        gravity: -0.1,
        from: 0.05,
        to: 0.17,
        life: Math.trunc(22 + next() * 10),
        tint: "#fff6e6",
      });
    }
  }

  /** Nuts and chips of paint, when a robot is hit. */
  nuts(x: number, y: number, count: number) {
    const { next } = this.random;
    for (let i = 0; i < count; i++) {
      this.emit(next() < 0.6 ? this.pictures.nut : this.pictures.chip, {
        x,
        y,
        vx: (next() - 0.5) * 2.4,
        vy: 1 + next() * 1.6,
        gravity: 7,
        spin: (next() - 0.5) * 16,
        from: 0.045,
        to: 0.045,
        life: 46,
        bounces: true,
        tint: next() < 0.5 ? "#ffffff" : "#ffd98a",
      });
    }
  }

  /** The picture of a comic word, drawn the first time it is needed. */
  word(text: string) {
    let picture = this.words.get(text);
    if (!picture) this.words.set(text, (picture = paintWord(text)));
    return picture;
  }
}
