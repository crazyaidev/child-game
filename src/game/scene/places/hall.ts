import * as THREE from "three";
import { lerp, PI } from "../../math";
import { Random } from "../../sim/random";
import { glowPicture } from "../air";
import { writeDown } from "../lettering";
import { Masonry } from "../masonry";
import { matte, paint } from "../parts";
import type { Place, PlaceLight } from "../place";
import { lacquer, lattice, planks, relief, weather } from "../surfaces";

/** The wall behind the fighters. */
const WALL = -2.75;
const HIGH = 2.9;

/** A training hall at night, with paper lanterns. */
export function buildHall(): Place {
  const group = new THREE.Group();
  group.add(shell(), windows(), scrolls(), drum(), dummy());
  const lanterns = new Lanterns([
    { x: -1.86, y: 1.66, z: -2.1, size: 0.23 },
    { x: 1.86, y: 1.66, z: -2.1, size: 0.23 },
    { x: -3.15, y: 1.6, z: -1.8, size: 0.23 },
    { x: 3.15, y: 1.6, z: -1.8, size: 0.23 },
    { x: -4.6, y: 1.62, z: -1.4, size: 0.23 },
    { x: 4.6, y: 1.62, z: -1.4, size: 0.23 },
  ]);
  const motes = new Motes();
  group.add(lanterns.group, motes.points);
  const light: PlaceLight = {
    sky: "#0f1318",
    haze: "#1d1a1a",
    hazeFrom: 1.6,
    hazeTo: 11,
    sun: { colour: "#ffe8cc", strength: 4.2, from: [-1.7, 3.6, 3.3] },
    fill: { colour: "#ffe0c2", strength: 1.3, from: [3, 1.4, 2.8] },
    rim: { colour: "#9dbdf0", strength: 2.6, from: [1, 3.3, -2.6] },
    around: { above: "#55483f", level: "#86705f", below: "#4a382e", strength: 0.9 },
    exposure: 1.05,
  };
  return {
    group,
    says: "A training hall at night, lit by lanterns",
    dust: "#cdb79a",
    light,
    move(clock, wind) {
      lanterns.move(clock, wind);
      motes.move(clock);
    },
  };
}

/** Floor, walls, columns and beams. */
function shell() {
  const work = new Masonry();
  const floor = planks(9, 25, 44, 30, { roughness: 0.34 });
  const red = lacquer("#5e2018", 0.34);
  const dark = lacquer("#2c1a12", 0.6);
  const plaster = relief(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = "#5b5043";
      g.fillRect(0, 0, w, h);
      weather(g, 0.3, { cells: 3, octaves: 6, seed: 41 });
      const damp = g.createLinearGradient(0, h * 0.6, 0, h);
      damp.addColorStop(0, "rgb(30 18 10/0)");
      damp.addColorStop(1, "rgb(30 18 10/.4)");
      g.fillStyle = damp;
      g.fillRect(0, 0, w, h);
    },
    (g, w, h) => {
      g.fillStyle = "#888";
      g.fillRect(0, 0, w, h);
      weather(g, 0.4, { cells: 10, octaves: 5, seed: 42 });
    },
    { bumpScale: 1 },
  );
  work.box(floor, [16, 0.1, 9], [0, -0.05, 0.4], { picture: 2.3 });
  work.box(plaster, [16, HIGH, 0.1], [0, HIGH / 2, WALL - 0.05], { picture: HIGH });
  work.box(dark, [16, 0.16, 0.06], [0, 0.08, WALL + 0.02], { picture: 1.4 });
  work.box(dark, [16, 0.07, 0.07], [0, 0.92, WALL + 0.02], { picture: 1.4 });
  work.box(dark, [16, 0.13, 0.12], [0, 2.32, WALL + 0.05], { picture: 1.4 });
  work.box(dark, [16, 0.18, 0.16], [0, 2.78, WALL + 0.06], { picture: 1.4 });
  for (const x of [-6.2, -3.72, -1.24, 1.24, 3.72, 6.2]) {
    work.add(new THREE.CylinderGeometry(0.105, 0.11, HIGH, 20), red, {
      at: [x, HIGH / 2, WALL + 0.12],
    });
    work.add(new THREE.CylinderGeometry(0.15, 0.17, 0.1, 20), matte("#6f675c"), {
      at: [x, 0.05, WALL + 0.12],
    });
    // beams run from the columns towards us
    work.box(dark, [0.13, 0.17, 3.4], [x, 2.62, WALL + 1.7], { picture: 1.3 });
    work.box(red, [0.09, 0.09, 0.5], [x, 2.47, WALL + 0.42], { picture: 1 });
  }
  work.box(dark, [16, 0.15, 0.15], [0, 2.5, -1.85], { picture: 1.4 });
  work.box(dark, [16, 0.1, 4], [0, HIGH + 0.05, WALL + 1.9], { picture: 1.3 });

  // the mat where they fight
  const mat = relief(
    1024,
    512,
    (g, w, h) => {
      g.fillStyle = "#94805f";
      g.fillRect(0, 0, w, h);
      const { next } = new Random(4);
      for (let y = 0; y < h; y += 4) {
        g.fillStyle = `rgb(${next() < 0.5 ? "50 34 10" : "240 214 150"}/${0.05 + next() * 0.12})`;
        g.fillRect(0, y, w, 3);
      }
      g.fillStyle = "rgb(40 26 8/.2)";
      for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 2, h);
      weather(g, 0.2, { cells: 4, octaves: 5, seed: 43 });
      g.strokeStyle = "#38241c";
      g.lineWidth = 34;
      g.strokeRect(0, 0, w, h);
      g.strokeStyle = "#8c3327";
      g.lineWidth = 6;
      g.strokeRect(30, 30, w - 60, h - 60);
    },
    (g, w, h) => {
      for (let y = 0; y < h; y += 4) {
        g.fillStyle = y % 8 ? "#999" : "#555";
        g.fillRect(0, y, w, 4);
      }
      g.fillStyle = "rgb(0 0 0/.4)";
      for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 2, h);
    },
    { roughness: 0.92, bumpScale: 1.2 },
  );
  for (const x of [-1.72, 1.72]) {
    work.add(new THREE.BoxGeometry(3.42, 0.024, 2.05), mat, { at: [x, -0.0115, 0.1] });
  }
  return work.build();
}

/** Lattice windows with the moon behind them. */
function windows() {
  const work = new Masonry();
  const moonlit = lattice("#150d09", "#3f5f8c", { panel: 0, cells: 9, glow: 0.7 });
  const frame = lacquer("#3a2015", 0.5);
  for (const middle of [-4.96, -2.48, 2.48, 4.96]) {
    for (const side of [-1, 1]) {
      const x = middle + side * 0.46;
      work.add(new THREE.PlaneGeometry(0.84, 1.24), moonlit, { at: [x, 1.6, WALL + 0.012] });
      for (const edge of [-1, 1])
        work.box(frame, [0.05, 1.34, 0.05], [x + edge * 0.44, 1.6, WALL + 0.02]);
    }
    work.box(frame, [1.9, 0.06, 0.07], [middle, 2.26, WALL + 0.02]);
    work.box(frame, [1.94, 0.06, 0.12], [middle, 0.95, WALL + 0.04]);
  }
  return work.build();
}

/** Three scrolls: one word, and the two lines that hang beside it. */
function scrolls() {
  const group = new THREE.Group();
  const rod = lacquer("#2a140d", 0.4);
  /** How high the middle of a scroll hangs. */
  const middle = 1.5;
  const hang = (text: string, x: number, width: number, height: number, size: number) => {
    const w = Math.round(512 * width);
    const h = Math.round(512 * height);
    const paper = paint(w, h, (g) => {
      g.fillStyle = "#6f6a52";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#e6dcc2";
      g.fillRect(w * 0.08, h * 0.07, w * 0.84, h * 0.86);
      weather(g, 0.16, { cells: 4, octaves: 5, seed: 45 });
      g.fillStyle = "#1a1714";
      const total = text.length * size * 1.06;
      writeDown(g, text, w / 2, (h - total) / 2, size);
      g.fillStyle = "#b03325";
      g.fillRect(w * 0.74, h * 0.85, w * 0.1, w * 0.1);
    });
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      matte("#fff", { map: paper, roughness: 1 }),
    );
    mesh.position.set(x, middle, WALL + 0.03);
    mesh.receiveShadow = true;
    group.add(mesh);
    for (const end of [-1, 1]) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, width + 0.08, 10), rod);
      stick.rotation.z = PI / 2;
      stick.position.set(x, middle + (end * height) / 2, WALL + 0.035);
      group.add(stick);
    }
  };
  hang("武", 0, 0.8, 1.04, 300);
  hang("以柔克剛", 0.68, 0.26, 1.04, 98);
  hang("天道酬勤", -0.68, 0.26, 1.04, 98);
  return group;
}

/** A big drum on a stand. */
function drum() {
  const group = new THREE.Group();
  const work = new Masonry();
  const red = lacquer("#8a2a1c", 0.3);
  const wood = lacquer("#3a2015", 0.5);
  const brass = matte("#c1913c", { roughness: 0.36, metalness: 0.75 });
  const skin = matte("#fff", {
    roughness: 0.8,
    map: paint(256, 256, (g) => {
      g.fillStyle = "#d8c59c";
      g.fillRect(0, 0, 256, 256);
      const worn = g.createRadialGradient(128, 128, 10, 128, 128, 120);
      worn.addColorStop(0, "rgb(120 84 44/.5)");
      worn.addColorStop(0.5, "rgb(120 84 44/.12)");
      worn.addColorStop(1, "rgb(70 40 20/.35)");
      g.fillStyle = worn;
      g.fillRect(0, 0, 256, 256);
      weather(g, 0.2, { cells: 5, octaves: 5, seed: 46, tile: 256 });
    }),
  });
  const barrel = new THREE.LatheGeometry(
    Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      return new THREE.Vector2(0.37 + 0.075 * Math.sin(t * PI), (t - 0.5) * 0.56);
    }),
    36,
  );
  work.add(barrel, red, { turned: [PI / 2, 0, 0] });
  for (const side of [-1, 1]) {
    work.add(new THREE.CircleGeometry(0.372, 36), skin, {
      at: [0, 0, side * 0.281],
      turned: [0, side < 0 ? PI : 0, 0],
    });
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * 2 * PI;
      work.add(new THREE.SphereGeometry(0.014, 6, 5), brass, {
        at: [Math.cos(angle) * 0.385, Math.sin(angle) * 0.385, side * 0.255],
      });
    }
  }
  for (const x of [-1, 1]) {
    work.box(wood, [0.07, 1.06, 0.07], [x * 0.5, -0.27, 0]);
    work.box(wood, [0.09, 0.07, 0.62], [x * 0.5, -0.8, 0]);
    work.add(new THREE.TorusGeometry(0.05, 0.012, 8, 16), brass, { at: [x * 0.45, 0, 0] });
  }
  work.box(wood, [1.0, 0.06, 0.06], [0, -0.62, 0]);
  work.box(wood, [1.2, 0.07, 0.08], [0, 0.55, 0]);
  group.add(work.build());
  group.position.set(-2.55, 0.83, -2.02);
  group.rotation.y = 0.34;
  return group;
}

/** The wooden dummy for training, with three arms and a leg. */
function dummy() {
  const work = new Masonry();
  const wood = planks(3, 28, 42, 44, { roughness: 0.55 });
  const frame = lacquer("#3a2015", 0.5);
  const trunk = new THREE.CylinderGeometry(0.115, 0.115, 0.86, 22);
  work.add(trunk, wood, { at: [0, 0.68, 0] });
  const arm = new THREE.CylinderGeometry(0.018, 0.027, 0.34, 12);
  for (const [y, x, turn] of [
    [0.96, -0.05, 0.26],
    [0.92, 0.05, -0.26],
    [0.7, 0, 0],
  ]) {
    work.add(arm, wood, { at: [x + Math.sin(-turn) * 0.24, y, 0.25], turned: [PI / 2, 0, turn] });
  }
  work.add(new THREE.CylinderGeometry(0.026, 0.03, 0.24, 12), wood, {
    at: [0, 0.42, 0.18],
    turned: [PI / 2 + 0.5, 0, 0],
  });
  work.add(new THREE.CylinderGeometry(0.026, 0.026, 0.26, 12), wood, {
    at: [0, 0.25, 0.27],
    turned: [0.12, 0, 0],
  });
  for (const side of [-1, 1]) work.box(frame, [0.07, 1.5, 0.07], [side * 0.42, 0.75, -0.16]);
  for (const y of [0.46, 0.94]) work.box(frame, [0.92, 0.05, 0.035], [0, y, -0.13]);
  work.box(frame, [0.98, 0.07, 0.3], [0, 0.035, -0.16]);
  const group = work.build();
  group.position.set(2.5, 0, -2.0);
  group.rotation.y = -0.42;
  return group;
}

/** Paper lanterns on cords. A gust makes them swing. */
class Lanterns {
  readonly group = new THREE.Group();
  private readonly hung: { swing: THREE.Group; glow: THREE.Sprite; phase: number }[];

  constructor(spots: readonly { x: number; y: number; z: number; size: number }[]) {
    const paper = matte("#fff", {
      roughness: 0.9,
      emissive: "#ff8a3c",
      emissiveIntensity: 1.5,
      map: paint(256, 256, (g, w, h) => {
        g.fillStyle = "#f07a2e";
        g.fillRect(0, 0, w, h);
        g.fillStyle = "rgb(90 10 0/.4)";
        for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 2, h);
        g.fillStyle = "#ffd58a";
        for (const x of [0, 128]) writeDown(g, "武", x + 64, 76, 100);
      }),
    });
    paper.emissiveMap = paint(8, 128, (g) => {
      const shine = g.createLinearGradient(0, 0, 0, 128);
      shine.addColorStop(0, "#7a2a10");
      shine.addColorStop(0.45, "#ffcf8a");
      shine.addColorStop(1, "#8a3010");
      g.fillStyle = shine;
      g.fillRect(0, 0, 8, 128);
    });
    const cap = matte("#c1913c", { roughness: 0.4, metalness: 0.7 });
    const cord = matte("#2a1710");
    const tassel = matte("#b8392b", { roughness: 1 });
    const halo = glowPicture();
    const body = new THREE.LatheGeometry(
      Array.from({ length: 15 }, (_, i) => {
        const t = i / 14;
        return new THREE.Vector2(0.36 + 0.64 * Math.sin(t * PI) ** 0.62, (t - 0.5) * 1.62);
      }),
      28,
    );
    this.hung = spots.map(({ x, y, z, size }, i) => {
      const swing = new THREE.Group();
      swing.position.set(x, y + 0.72, z);
      const work = new Masonry();
      const r = size * 0.66;
      const at = -0.72;
      work.add(body, paper, { at: [0, at, 0], size: r });
      for (const end of [-1, 1]) {
        work.add(new THREE.CylinderGeometry(0.4, 0.4, 0.16, 20), cap, {
          at: [0, at + end * r * 0.86, 0],
          size: r,
        });
      }
      work.add(new THREE.CylinderGeometry(0.004, 0.004, 0.72 - r, 5), cord, {
        at: [0, (at + r) / 2, 0],
      });
      work.add(new THREE.CylinderGeometry(0.012, 0.026, 0.17, 8), tassel, {
        at: [0, at - r - 0.09, 0],
      });
      swing.add(work.build({ receives: false }));
      const material = new THREE.SpriteMaterial({
        map: halo,
        color: "#ff9a4a",
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      const glow = new THREE.Sprite(material);
      glow.position.y = at;
      glow.scale.setScalar(size * 6.4);
      swing.add(glow);
      this.group.add(swing);
      return { swing, glow, phase: i * 1.9 };
    });
    // they light the wall and the beams near them
    for (const x of [-2.4, 2.4]) {
      const lamp = new THREE.PointLight("#ff8f42", 3, 4.4, 1.7);
      lamp.position.set(x, 1.6, -1.6);
      this.group.add(lamp);
    }
  }

  move(clock: number, wind: number) {
    for (const { swing, glow, phase } of this.hung) {
      swing.rotation.z = (0.02 + 0.1 * wind) * Math.sin(clock * 2.1 + phase);
      swing.rotation.x = (0.012 + 0.08 * wind) * Math.sin(clock * 1.7 + phase * 2);
      glow.material.opacity = 0.5 + 0.04 * Math.sin(clock * 7 + phase) * Math.sin(clock * 3.1);
    }
  }
}

/** Dust that hangs in the light. */
class Motes {
  readonly points: THREE.Points;
  private readonly home: Float32Array;

  constructor(count = 90) {
    const { next } = new Random(61);
    this.home = Float32Array.from({ length: count * 3 }, (_, i) =>
      i % 3 === 0
        ? lerp(-3.6, 3.6, next())
        : i % 3 === 1
          ? 0.1 + next() * 2
          : lerp(-2.2, 1.1, next()),
    );
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.BufferAttribute(this.home.slice(), 3));
    const material = new THREE.PointsMaterial({
      map: glowPicture(),
      color: "#ffc98a",
      size: 0.022,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(shape, material);
    this.points.frustumCulled = false;
  }

  move(clock: number) {
    const { position } = this.points.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = this.home.subarray(i * 3, i * 3 + 3);
      position.setXYZ(
        i,
        x + 0.16 * Math.sin(clock * 0.21 + i),
        y + 0.12 * Math.sin(clock * 0.17 + i * 1.7),
        z + 0.1 * Math.sin(clock * 0.13 + i * 2.3),
      );
    }
    position.needsUpdate = true;
  }
}
