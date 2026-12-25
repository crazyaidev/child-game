import * as THREE from "three";
import { clamp, lerp } from "../math";
import { Random } from "../sim/random";
import { paint } from "./parts";
import { writeDown } from "./lettering";

/* Everything in a place that moves with the wind. */

/* ---------------- banners ---------------- */

const ACROSS = 6;
const DOWN = 16;

interface BannerSpot {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  turned?: number;
  dye: string;
  text?: string;
  ink?: string;
}

/** Long strips of dyed cloth that hang from a rod. */
export class Banners {
  readonly group = new THREE.Group();
  private readonly strips: { shape: THREE.PlaneGeometry; spot: BannerSpot; phase: number }[];

  constructor(spots: readonly BannerSpot[]) {
    this.strips = spots.map((spot, i) => {
      const { x, y, z, width, height, turned = 0 } = spot;
      const shape = new THREE.PlaneGeometry(width, height, ACROSS, DOWN).translate(
        0,
        -height / 2,
        0,
      );
      const cloth = new THREE.MeshStandardMaterial({
        map: dyedCloth(spot),
        roughness: 0.95,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(shape, cloth);
      mesh.position.set(x, y, z);
      mesh.rotation.y = turned;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return { shape, spot, phase: i * 1.7 };
    });
  }

  /** @param wind 0 is a breeze, 1 a gust */
  move(clock: number, wind: number) {
    for (const { shape, spot, phase } of this.strips) {
      const { position } = shape.attributes;
      const { width, height } = spot;
      const strength = 0.045 + 0.16 * wind;
      for (let i = 0; i < position.count; i++) {
        const column = i % (ACROSS + 1);
        const down = Math.floor(i / (ACROSS + 1)) / DOWN;
        const side = column / ACROSS - 0.5;
        const wave =
          Math.sin(clock * 1.5 + phase - down * 4.2 + side) +
          0.5 * Math.sin(clock * 2.7 + phase * 2 - down * 7 + side * 3);
        position.setZ(i, down * strength * (wave + 0.7 * wind));
        position.setX(
          i,
          side * width + down * strength * 0.5 * Math.sin(clock * 1.1 + phase - down * 2),
        );
        position.setY(i, -down * height);
      }
      position.needsUpdate = true;
      shape.computeVertexNormals();
    }
  }
}

/** Hand-dyed: never quite even, darker at the hem, with the name written by hand. */
function dyedCloth({ dye, width, height, text, ink = "#f1ece0" }: BannerSpot) {
  const w = 192;
  const h = Math.round((w * height) / width);
  return paint(w, h, (g) => {
    g.fillStyle = dye;
    g.fillRect(0, 0, w, h);
    const { next } = new Random(h + dye.length);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = next() < 0.5 ? "rgb(0 0 0/.045)" : "rgb(255 255 255/.04)";
      g.beginPath();
      g.ellipse(next() * w, next() * h, 20 + next() * 60, 30 + next() * 140, next() * 3, 0, 7);
      g.fill();
    }
    const hem = g.createLinearGradient(0, h * 0.8, 0, h);
    hem.addColorStop(0, "rgb(0 0 0/0)");
    hem.addColorStop(1, "rgb(0 0 0/.3)");
    g.fillStyle = hem;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "rgb(255 255 255/.05)";
    for (let x = 0; x < w; x += 3) g.fillRect(x, 0, 1, h);
    g.fillStyle = "rgb(0 0 0/.06)";
    for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
    if (!text) return;
    g.fillStyle = ink;
    const size = Math.min(w * 0.74, (h * 0.8) / text.length);
    writeDown(g, text, w / 2, h * 0.1, size, 1.08);
  });
}

/* ---------------- mist ---------------- */

interface Bank {
  at: readonly [number, number, number];
  size: readonly [number, number];
  thick: number;
}

/** Banks of mist that drift by. */
export class Mist {
  readonly group = new THREE.Group();
  private readonly banks: { mesh: THREE.Mesh; x: number; speed: number; phase: number }[];

  constructor(colour: string, banks: readonly Bank[]) {
    const map = paint(256, 128, (g) => {
      const { next } = new Random(31);
      for (let i = 0; i < 46; i++) {
        const x = 128 + (next() - 0.5) * 170;
        const y = 64 + (next() - 0.5) * 44;
        const r = 16 + next() * 34;
        const puff = g.createRadialGradient(x, y, 0, x, y, r);
        puff.addColorStop(0, "rgba(255,255,255,.17)");
        puff.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = puff;
        g.fillRect(0, 0, 256, 128);
      }
    });
    const shape = new THREE.PlaneGeometry(1, 1);
    this.banks = banks.map(({ at, size, thick }, i) => {
      const material = new THREE.MeshBasicMaterial({
        map,
        color: colour,
        opacity: thick,
        transparent: true,
        depthWrite: false,
        fog: false,
      });
      const mesh = new THREE.Mesh(shape, material);
      mesh.position.set(...at);
      mesh.scale.set(...size, 1);
      mesh.renderOrder = -1;
      this.group.add(mesh);
      return { mesh, x: at[0], speed: 0.05 + 0.02 * (i % 3), phase: i * 2.1 };
    });
  }

  move(clock: number) {
    for (const { mesh, x, speed, phase } of this.banks) {
      mesh.position.x = x + 1.4 * Math.sin(clock * speed + phase);
    }
  }
}

/* ---------------- leaves ---------------- */

interface Leaf {
  x: number;
  y: number;
  z: number;
  phase: number;
  size: number;
  vx: number;
  vy: number;
}

const turned = new THREE.Object3D();

/** Leaves or petals that sail down, and fly up when somebody hits hard. */
export class Falling {
  readonly mesh: THREE.InstancedMesh;
  private readonly leaves: Leaf[];
  private readonly random: Random;

  constructor(
    count: number,
    picture: THREE.Texture,
    tints: readonly string[],
    private readonly room: { wide: number; high: number; near: number; far: number },
    private readonly size: number,
  ) {
    this.random = new Random(count * 13);
    const { next } = this.random;
    const material = new THREE.MeshStandardMaterial({
      map: picture,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.8,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.5), material, count);
    this.mesh.frustumCulled = false;
    this.leaves = Array.from({ length: count }, (_, i) => {
      this.mesh.setColorAt(i, new THREE.Color(this.random.pick(tints)));
      return {
        x: (next() - 0.5) * room.wide,
        y: next() * room.high,
        z: lerp(room.far, room.near, next()),
        phase: next() * 20,
        size: size * (0.7 + next() * 0.6),
        vx: 0,
        vy: 0,
      };
    });
  }

  move(clock: number, wind: number, seconds: number) {
    const { wide, high } = this.room;
    const { next } = this.random;
    this.leaves.forEach((leaf, i) => {
      const { phase } = leaf;
      // a gust picks up what lies close to the floor
      if (wind > 0.5 && leaf.y < 0.35 && next() < 0.25) {
        leaf.vy = 0.5 + next() * 1.3 * wind;
        leaf.vx = (next() - 0.5) * 2.4;
      }
      leaf.vx = lerp(
        leaf.vx,
        0.07 + 0.12 * Math.sin(clock * 0.9 + phase),
        clamp(seconds * 1.6, 0, 1),
      );
      leaf.vy = lerp(
        leaf.vy,
        -0.16 - 0.06 * Math.sin(clock * 1.7 + phase),
        clamp(seconds * 2, 0, 1),
      );
      const lies = leaf.y <= 0.008 && leaf.vy < 0;
      if (!lies) {
        leaf.x += leaf.vx * seconds;
        leaf.y += leaf.vy * seconds;
      }
      if (leaf.x > wide / 2) leaf.x -= wide;
      if (leaf.y < 0.008) {
        leaf.y = 0.008;
        // it lies there for a while before the next one falls
        if (next() < seconds * 0.12) {
          leaf.y = high;
          leaf.x = (next() - 0.5) * wide;
        }
      }
      turned.position.set(leaf.x, leaf.y, leaf.z);
      if (lies) turned.rotation.set(-Math.PI / 2, 0, phase);
      else {
        turned.rotation.set(
          0.9 * Math.sin(clock * 1.9 + phase),
          clock * 0.8 + phase,
          0.8 * Math.sin(clock * 1.3 + phase * 2),
        );
      }
      turned.scale.setScalar(leaf.size);
      turned.updateMatrix();
      this.mesh.setMatrixAt(i, turned.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** A single long leaf, for grass and bamboo. */
export const leafPicture = () =>
  paint(64, 32, (g) => {
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(1, 16);
    g.quadraticCurveTo(24, 3, 63, 15);
    g.quadraticCurveTo(24, 29, 1, 16);
    g.fill();
    g.strokeStyle = "rgb(0 0 0/.28)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(3, 16);
    g.lineTo(58, 15.5);
    g.stroke();
  });

/** A petal of a plum tree. */
export const petalPicture = () =>
  paint(64, 32, (g) => {
    g.translate(32, 16);
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(-26, 0);
    g.bezierCurveTo(-14, -18, 16, -18, 26, -5);
    g.lineTo(20, 0);
    g.lineTo(26, 5);
    g.bezierCurveTo(16, 18, -14, 18, -26, 0);
    g.fill();
  });

/* ---------------- smoke ---------------- */

/** A thin thread of smoke. */
export class Smoke {
  readonly group = new THREE.Group();
  private readonly puffs: THREE.Sprite[];

  constructor(
    private readonly from: readonly [number, number, number],
    private readonly high: number,
    colour = "#eef0ec",
    count = 9,
  ) {
    const map = paint(64, 64, (g) => {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 31);
      r.addColorStop(0, "rgba(255,255,255,.6)");
      r.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    });
    this.puffs = Array.from({ length: count }, () => {
      const material = new THREE.SpriteMaterial({
        map,
        color: colour,
        depthWrite: false,
        fog: true,
      });
      const sprite = new THREE.Sprite(material);
      this.group.add(sprite);
      return sprite;
    });
  }

  move(clock: number, wind: number) {
    const [x, y, z] = this.from;
    this.puffs.forEach((puff, i) => {
      const age = (clock * 0.11 + i / this.puffs.length) % 1;
      const drift = age * age * (0.35 + wind * 0.8);
      puff.position.set(
        x + drift + 0.05 * age * Math.sin(clock * 1.3 + i * 2 + age * 5),
        y + age * this.high,
        z,
      );
      puff.scale.setScalar(0.07 + age * 0.42);
      puff.material.opacity = 0.34 * Math.sin(Math.PI * Math.min(1, age * 1.04));
    });
  }
}

/* ---------------- light ---------------- */

/** A soft glow round a lamp. */
export function glowPicture() {
  return paint(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 2, 64, 64, 63);
    r.addColorStop(0, "rgba(255,255,255,.9)");
    r.addColorStop(0.18, "rgba(255,255,255,.42)");
    r.addColorStop(0.5, "rgba(255,255,255,.12)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
}
