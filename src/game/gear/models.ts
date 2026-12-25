import * as THREE from "three";
import { PI } from "../math";
import { lettering } from "../scene/lettering";
import {
  ball,
  doubleSided,
  enamel,
  hoop,
  matte,
  paint,
  put,
  roundedBox,
  stick,
} from "../scene/parts";
import { weather } from "../scene/surfaces";

/* What each piece of gear looks like. Everything is held along y, with the hand at the origin. */

/** Turns a profile of [radius, height] pairs into a round shape. */
const lathe = (profile: readonly (readonly [number, number])[], segments = 40) =>
  new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  );

const black = matte("#22252c", { roughness: 0.55 });
const grip = matte("#1d2027", { roughness: 0.85 });
const chrome = matte("#cfd5de", { roughness: 0.24, metalness: 0.9 });
const ash = matte("#d7a866", { roughness: 0.55 });

const waxwood = matte("#d8b782", { roughness: 0.5 });
const cord = matte("#b99a63", { roughness: 1 });

/** Cloth that is wound round a grip, or sewn over padding. */
const wound = (colour: string, seam: string, turns: number) =>
  matte("#fff", {
    roughness: 0.95,
    map: paint(64, 256, (g, w, h) => {
      g.fillStyle = colour;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = seam;
      g.lineWidth = 3;
      for (let i = -1; i <= turns; i++) {
        g.beginPath();
        g.moveTo(0, (i * h) / turns);
        g.lineTo(w, ((i + 0.6) * h) / turns);
        g.stroke();
      }
      weather(g, 0.16, { cells: 5, octaves: 4, seed: 81, tile: 128 });
    }),
  });

/** A padded sleeve with round ends, from one height to another. */
const sleeve = (radius: number, from: number, to: number) =>
  new THREE.CapsuleGeometry(radius, to - from - 2 * radius, 8, 22).translate(0, (from + to) / 2, 0);

/* ---------------- what beginners practise with ---------------- */

/** A short stick with a padded sleeve. */
export function shortStick() {
  const g = new THREE.Group();
  put(
    g,
    new THREE.CylinderGeometry(0.0098, 0.0098, 0.12, 18),
    wound("#2a2522", "#4d443d", 9),
    [0, 0.012, 0],
  );
  put(g, ball, waxwood, [0, -0.05, 0], [0.012, 0.007, 0.012]);
  put(g, sleeve(0.0172, 0.062, 0.272), wound("#2c4a7a", "#22395f", 5));
  for (const y of [0.09, 0.244]) {
    put(g, hoop(0.0172, 0.0021), matte("#d8a03a", { roughness: 0.8 }), [0, y, 0], 1, [
      PI / 2,
      0,
      0,
    ]);
  }
  return g;
}

/** Waxwood, with padding on both ends. */
export function practiceStaff() {
  const g = new THREE.Group();
  put(g, new THREE.CylinderGeometry(0.0084, 0.0092, 0.6, 18), waxwood, [0, 0.14, 0]);
  const padding = wound("#8f3427", "#6f261c", 3);
  for (const [from, to] of [
    [-0.176, -0.074],
    [0.344, 0.456],
  ]) {
    put(g, sleeve(0.0158, from, to), padding);
    const end = from < 0 ? to - 0.012 : from + 0.012;
    put(g, hoop(0.0142, 0.0024), cord, [0, end, 0], 1, [PI / 2, 0, 0]);
  }
  for (const y of [-0.02, 0.05]) {
    put(g, hoop(0.0094, 0.0017), cord, [0, y, 0], 1, [PI / 2, 0, 0]);
  }
  return g;
}

/** A big pad with straps on its back. Its face looks along z. */
export function kickShield() {
  const g = new THREE.Group();
  const pad = new THREE.Group();
  pad.position.set(0, 0.075, 0);
  g.add(pad);
  const hide = matte("#22282b", { roughness: 0.62 });
  put(pad, roundedBox(0.15, 0.205, 0.046, 0.021), hide, [0, 0, 0.024]);
  const face = paint(256, 256, (c) => {
    c.fillStyle = "#e6dcc2";
    c.beginPath();
    c.arc(128, 128, 124, 0, 7);
    c.fill();
    c.fillStyle = "#a3352a";
    c.beginPath();
    c.arc(128, 128, 104, 0, 7);
    c.fill();
    c.fillStyle = "#e6dcc2";
    c.font = lettering(150);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("武", 128, 136);
    c.globalCompositeOperation = "source-atop";
    weather(c, 0.3, { cells: 7, octaves: 4, seed: 82, tile: 256 });
  });
  put(
    pad,
    new THREE.CircleGeometry(0.056, 40),
    matte("#fff", { map: face, transparent: true, roughness: 0.75 }),
    [0, 0, 0.0476],
  );
  const strap = matte("#8a6a3c", { roughness: 0.85 });
  for (const y of [-0.05, 0.045]) {
    put(
      pad,
      new THREE.TorusGeometry(0.03, 0.006, 8, 20, PI),
      strap,
      [0, y, 0.002],
      [1.2, 1, 1],
      [-PI / 2, 0, 0],
    );
  }
  return g;
}

/** A cloth ball on a cord. It lives in the room, because it leaves the hand. */
export function ropeBall() {
  const g = new THREE.Group();
  const reel = new THREE.Group();
  g.add(reel);
  const cloth = paint(256, 128, (c, w, h) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? "#8f3427" : "#d8a03a";
      c.fillRect((i * w) / 8, 0, w / 8 + 1, h);
      c.fillStyle = "rgb(20 10 4/.5)";
      c.fillRect((i * w) / 8, 0, 3, h);
    }
    weather(c, 0.2, { cells: 5, octaves: 4, seed: 83, tile: 128 });
  });
  put(reel, ball, matte("#fff", { map: cloth, roughness: 0.95 }), null, 0.03);
  const tuft = matte("#b8392b", { roughness: 1 });
  for (let i = 0; i < 5; i++) {
    const turn = (i - 2) * 0.24;
    put(
      reel,
      new THREE.ConeGeometry(0.0046, 0.034, 6),
      tuft,
      [Math.sin(turn) * 0.04, -0.043, 0],
      1,
      [PI, 0, turn],
    );
  }
  return { group: g, reel, string: new THREE.Mesh(stick, cord) };
}

/** Something thrown whose colour changes from one to the next. */
export interface Thrown {
  group: THREE.Group;
  colour: THREE.Color;
  /** The part that tumbles inside the group. */
  body?: THREE.Group;
}

/** A small bag of grain, sewn from six squares of cloth. */
export function throwingBag(): Thrown {
  const g = new THREE.Group();
  const cloth = matte("#2c4a7a", { roughness: 1 });
  const seam = matte("#e0d3b4", { roughness: 1 });
  put(g, roundedBox(0.07, 0.062, 0.066, 0.024), cloth, [0, 0, 0]);
  for (const turned of [
    [0, 0, 0],
    [0, PI / 2, 0],
    [PI / 2, 0, 0],
  ] as const) {
    put(g, hoop(0.0372, 0.0011), seam, null, [0.94, 0.9, 1], turned);
  }
  return { group: g, colour: cloth.color };
}

const RIBS = 13;
const SPREAD = 2.5;

/** A folding fan of red cloth with bamboo ribs. `open` runs from 0, folded, to 1. */
export function practiceFan() {
  const g = new THREE.Group();
  const [near, far] = [0.074, 0.198];
  const picture = paint(1024, 256, (c, w, h) => {
    c.fillStyle = "#a3352a";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#d8a03a";
    c.fillRect(0, 0, w, 12);
    c.fillStyle = "#f1e7cf";
    c.font = lettering(190);
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const [i, sign] of [..."風雷"].entries())
      c.fillText(sign, w * (0.36 + 0.28 * i), h * 0.54);
    weather(c, 0.18, { cells: 6, octaves: 4, seed: 84, tile: 256 });
  });
  const cloth = doubleSided(matte("#fff", { map: picture, roughness: 0.95 }));
  const bamboo = matte("#cfae74", { roughness: 0.6 });
  const half = SPREAD / (RIBS - 1) / 2 + 0.012;
  const blades = Array.from({ length: RIBS }, (_, i) => {
    const blade = new THREE.Group();
    blade.position.z = (i - RIBS / 2) * 0.0007;
    g.add(blade);
    put(blade, roundedBox(0.0056, far + 0.02, 0.0016, 0.0007), bamboo, [0, (far - 0.02) / 2, 0]);
    // one strip of the cloth, with its part of the picture
    const strip = new THREE.PlaneGeometry(1, 1, 4, 1);
    const { position, uv } = strip.attributes;
    for (let k = 0; k < position.count; k++) {
      const turn = position.getX(k) * 2 * half;
      const r = position.getY(k) > 0 ? far : near;
      position.setXYZ(k, Math.sin(turn) * r, Math.cos(turn) * r, 0.0011);
      const across = (i / (RIBS - 1) - 0.5) * SPREAD + turn;
      uv.setX(k, across / (SPREAD + 2 * half) + 0.5);
    }
    put(blade, strip, cloth);
    return blade;
  });
  put(g, ball, matte("#3a2a20"), [0, 0, 0], [0.007, 0.007, 0.008]);
  const open = (share: number) =>
    blades.forEach((blade, i) => (blade.rotation.z = -(i / (RIBS - 1) - 0.5) * SPREAD * share));
  open(0);
  return { group: g, open };
}

/* ---------------- the grown-up's tools and sports gear ---------------- */

/** Red enamel outside, dark inside. */
export function fryingPan() {
  const g = new THREE.Group();
  const b = new THREE.Group();
  g.add(b);
  b.position.set(0, 0.163, 0);
  b.rotation.x = PI / 2;
  put(
    b,
    lathe([
      [0, -0.01],
      [0.052, -0.01],
      [0.0605, -0.006],
      [0.0715, 0.0135],
      [0.0735, 0.0145],
    ]),
    doubleSided(enamel("#d63b2b", { roughness: 0.28 })),
  );
  put(
    b,
    lathe([
      [0.0735, 0.0145],
      [0.0695, 0.013],
      [0.059, -0.0052],
      [0.05, -0.0075],
      [0, -0.0075],
    ]),
    doubleSided(matte("#2b2e35", { roughness: 0.42, metalness: 0.35 })),
  );
  put(b, hoop(0.0733, 0.0017), chrome, [0, 0.0145, 0], 1, [PI / 2, 0, 0]);
  put(b, hoop(0.036, 0.0007), matte("#4a4e57", { roughness: 0.5 }), [0, -0.0072, 0], 1, [
    PI / 2,
    0,
    0,
  ]);
  put(g, roundedBox(0.0105, 0.042, 0.0085, 0.003), chrome, [0, 0.079, 0.004]);
  put(g, roundedBox(0.0185, 0.105, 0.0135, 0.0062), black, [0, 0.018, 0]);
  put(g, hoop(0.0052, 0.0017), chrome, [0, -0.037, 0], 1, [0, 0, 0]);
  for (const y of [0.05, -0.012]) put(g, ball, chrome, [0, y, 0.0068], [0.0026, 0.0026, 0.0012]);
  return g;
}

export function baseballBat() {
  const g = new THREE.Group();
  const wood = paint(256, 512, (c, w, h) => {
    c.fillStyle = "#d9a45c";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      c.strokeStyle = `rgb(${120 + (i % 5) * 9} ${70 + (i % 4) * 8} 28/${0.1 + 0.1 * (i % 3)})`;
      c.lineWidth = 1 + (i % 4);
      c.beginPath();
      const x = (i * w) / 46;
      c.moveTo(x, 0);
      c.bezierCurveTo(
        x + 9 * Math.sin(i),
        h * 0.3,
        x - 9 * Math.cos(i * 2),
        h * 0.6,
        x + 6 * Math.sin(i * 3),
        h,
      );
      c.stroke();
    }
    c.fillStyle = "#8f1f2a";
    c.fillRect(0, h * 0.36, w, 9);
    c.fillRect(0, h * 0.36 + 16, w, 4);
  });
  put(
    g,
    lathe(
      [
        [0, -0.05],
        [0.01, -0.0495],
        [0.013, -0.0455],
        [0.0128, -0.0405],
        [0.0088, -0.036],
        [0.008, -0.02],
        [0.0083, 0.05],
        [0.0098, 0.12],
        [0.014, 0.2],
        [0.019, 0.265],
        [0.0205, 0.31],
        [0.0202, 0.34],
        [0.017, 0.3535],
        [0.0085, 0.359],
        [0, 0.36],
      ],
      28,
    ),
    matte("#fff", { map: wood, roughness: 0.38 }),
  );
  put(
    g,
    new THREE.CylinderGeometry(0.0092, 0.0088, 0.098, 20),
    matte("#fff", {
      map: paint(64, 128, (c) => {
        c.fillStyle = "#20242c";
        c.fillRect(0, 0, 64, 128);
        c.strokeStyle = "#3c424e";
        c.lineWidth = 4;
        for (let i = -2; i < 12; i++) {
          c.beginPath();
          c.moveTo(0, i * 14);
          c.lineTo(64, i * 14 + 12);
          c.stroke();
        }
      }),
      roughness: 0.9,
    }),
    [0, 0.018, 0],
  );
  return g;
}

export function sledgehammer() {
  const g = new THREE.Group();
  put(g, new THREE.CylinderGeometry(0.0092, 0.0112, 0.335, 18), ash, [0, 0.078, 0]);
  put(g, new THREE.CylinderGeometry(0.0128, 0.0135, 0.115, 18), grip, [0, -0.03, 0]);
  for (let i = 0; i < 5; i++) {
    put(g, hoop(0.013, 0.0014), black, [0, -0.075 + 0.022 * i, 0], 1, [PI / 2, 0, 0]);
  }
  const stripes = paint(
    128,
    32,
    (c) => {
      c.fillStyle = "#ffc93c";
      c.fillRect(0, 0, 128, 32);
      c.fillStyle = "#20242c";
      for (let i = -1; i < 6; i++) {
        c.beginPath();
        c.moveTo(i * 28, 32);
        c.lineTo(i * 28 + 14, 32);
        c.lineTo(i * 28 + 30, 0);
        c.lineTo(i * 28 + 16, 0);
        c.fill();
      }
    },
    [2, 1],
  );
  put(
    g,
    new THREE.CylinderGeometry(0.0104, 0.0104, 0.022, 18),
    matte("#fff", { map: stripes, roughness: 0.6 }),
    [0, 0.185, 0],
  );
  const h = new THREE.Group();
  h.position.y = 0.225;
  g.add(h);
  const steel = matte("#59616e", { roughness: 0.4, metalness: 0.75 });
  put(h, new THREE.CylinderGeometry(0.0285, 0.0285, 0.082, 8), steel, null, 1, [0, PI / 8, PI / 2]);
  for (const s of [-1, 1]) {
    put(h, new THREE.CylinderGeometry(0.0285, 0.0225, 0.012, 8), steel, [s * 0.047, 0, 0], 1, [
      0,
      PI / 8,
      (s * PI) / 2,
    ]);
    put(h, new THREE.CylinderGeometry(0.0218, 0.0218, 0.002, 28), chrome, [s * 0.0535, 0, 0], 1, [
      0,
      0,
      PI / 2,
    ]);
  }
  put(h, hoop(0.029, 0.0022), matte("#c2452f", { roughness: 0.5 }), [0, 0, 0], 1, [0, PI / 2, 0]);
  put(h, new THREE.CylinderGeometry(0.0085, 0.0085, 0.004, 16), ash, [0, 0.0295, 0]);
  return { group: g, head: h };
}

/** The case sits in his fist; the blade lives in the room, because it shoots out. */
export function tapeMeasure() {
  const g = new THREE.Group();
  const y = enamel("#ffc31f");
  put(g, roundedBox(0.03, 0.058, 0.054, 0.01), y, [-0.004, 0.026, 0.012]);
  put(g, roundedBox(0.0325, 0.04, 0.04, 0.012), grip, [-0.004, 0.022, 0.01]);
  const lab = paint(128, 128, (c) => {
    c.fillStyle = "#fff6e2";
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = "#d63b2b";
    c.fillRect(0, 84, 128, 18);
    c.fillStyle = "#1b2138";
    c.font = lettering(42);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("5m", 64, 50);
  });
  for (const s of [-1, 1]) {
    put(
      g,
      new THREE.CylinderGeometry(0.0165, 0.0165, 0.0015, 28),
      [y, matte("#fff", { map: lab }), matte("#fff", { map: lab })],
      [-0.004 + s * 0.0165, 0.024, 0.012],
      1,
      [0, 0, (-s * PI) / 2],
    );
  }
  put(g, roundedBox(0.012, 0.01, 0.02, 0.003), black, [-0.006, 0.058, 0.004]);
  const mouth = new THREE.Object3D();
  mouth.position.set(-0.012, 0.05, -0.012);
  g.add(mouth);
  const marks = paint(
    256,
    64,
    (c, w, h) => {
      c.fillStyle = "#ffd23a";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#fff3b8";
      c.fillRect(0, 0, w, 8);
      c.fillStyle = "#1b2138";
      for (let i = 0; i < 20; i++) {
        c.fillRect((i * w) / 20, h, 3, -(i % 10 === 0 ? 44 : i % 5 === 0 ? 32 : 20));
      }
      c.fillStyle = "#d63b2b";
      c.fillRect(w * 0.5 - 4, 0, 8, 22);
    },
    [1, 1],
  );
  const strip = new THREE.BoxGeometry(1, 0.0016, 0.0215).translate(0.5, 0, 0);
  const blade = new THREE.Mesh(
    strip,
    matte("#fff", { map: marks, roughness: 0.35, metalness: 0.15 }),
  );
  const hook = new THREE.Mesh(roundedBox(0.0035, 0.02, 0.024, 0.0015), chrome);
  return { group: g, mouth, blade, hook, marks };
}

export function paintCan(): Thrown {
  const g = new THREE.Group();
  const c = new THREE.Group();
  g.add(c);
  const col = matte("#ff5a36", { roughness: 0.35 });
  put(c, new THREE.CylinderGeometry(0.0345, 0.0345, 0.074, 30, 1, true), chrome);
  put(
    c,
    new THREE.CylinderGeometry(0.0351, 0.0351, 0.044, 30, 1, true),
    matte("#fff8ea", { roughness: 0.6 }),
    [0, -0.002, 0],
  );
  put(c, new THREE.CylinderGeometry(0.0354, 0.0354, 0.02, 30, 1, true), col, [0, -0.004, 0]);
  for (const y of [-0.037, 0.037]) {
    put(c, hoop(0.0347, 0.0018), chrome, [0, y, 0], 1, [PI / 2, 0, 0]);
  }
  put(c, new THREE.CylinderGeometry(0.0335, 0.0335, 0.002, 30), chrome, [0, -0.036, 0]);
  put(c, new THREE.CylinderGeometry(0.0325, 0.0325, 0.004, 30), col, [0, 0.033, 0]);
  for (const [a, l] of [
    [0.4, 0.02],
    [1.3, 0.012],
    [2.6, 0.026],
    [4.1, 0.016],
    [5.3, 0.022],
  ]) {
    put(c, new THREE.CapsuleGeometry(0.0042, l, 4, 8), col, [
      Math.cos(a) * 0.0348,
      0.035 - l / 2,
      Math.sin(a) * 0.0348,
    ]);
  }
  put(c, new THREE.TorusGeometry(0.0335, 0.0011, 6, 24, PI), chrome, [0, 0.034, 0], 1, [0, 0.6, 0]);
  return { group: g, colour: col.color, body: c };
}

/** Held by the neck. */
export function fireExtinguisher() {
  const g = new THREE.Group();
  const r = enamel("#d8281f", { roughness: 0.25 });
  put(
    g,
    lathe(
      [
        [0, -0.186],
        [0.024, -0.186],
        [0.0285, -0.182],
        [0.029, -0.172],
        [0.029, -0.06],
        [0.0265, -0.044],
        [0.018, -0.032],
        [0.0095, -0.027],
        [0.009, 0.012],
        [0, 0.012],
      ],
      32,
    ),
    r,
  );
  put(g, new THREE.CylinderGeometry(0.0296, 0.0296, 0.01, 32), black, [0, -0.18, 0]);
  const lab = paint(256, 128, (c) => {
    c.fillStyle = "#fff6e2";
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = "#d8281f";
    for (const x of [64, 192]) {
      c.beginPath();
      c.moveTo(x, 20);
      c.bezierCurveTo(x + 40, 56, x + 34, 104, x, 108);
      c.bezierCurveTo(x - 36, 104, x - 30, 66, x - 10, 52);
      c.bezierCurveTo(x - 6, 64, x + 4, 62, x, 20);
      c.fill();
      c.fillStyle = "#ffc23d";
      c.beginPath();
      c.ellipse(x, 88, 11, 16, 0, 0, 7);
      c.fill();
      c.fillStyle = "#d8281f";
    }
  });
  put(
    g,
    new THREE.CylinderGeometry(0.0294, 0.0294, 0.048, 32, 1, true),
    matte("#fff", { map: lab, roughness: 0.5 }),
    [0, -0.112, 0],
  );
  put(g, new THREE.CylinderGeometry(0.0105, 0.0105, 0.02, 18), chrome, [0, 0.02, 0]);
  put(g, roundedBox(0.05, 0.0075, 0.013, 0.003), black, [0.012, 0.034, 0], 1, [0, 0, 0.1]);
  put(g, roundedBox(0.046, 0.0065, 0.012, 0.003), black, [0.014, 0.02, 0], 1, [0, 0, -0.12]);
  put(g, new THREE.CylinderGeometry(0.005, 0.005, 0.03, 14), black, [-0.022, 0.028, 0], 1, [
    0,
    0,
    PI / 2,
  ]);
  put(
    g,
    new THREE.CylinderGeometry(0.0065, 0.0165, 0.04, 22, 1, true),
    doubleSided(black),
    [-0.052, 0.028, 0],
    1,
    [0, 0, -PI / 2],
  );
  put(g, ball, matte("#fff6e2"), [0, 0.01, 0.0105], [0.0062, 0.0062, 0.003]);
  const nozzle = new THREE.Object3D();
  nozzle.position.set(-0.075, 0.028, 0);
  g.add(nozzle);
  return { group: g, nozzle };
}
