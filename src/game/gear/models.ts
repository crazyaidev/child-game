import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { PI } from "../math";
import { SoftBody } from "../physics/soft-body";
import { lettering } from "../scene/lettering";
import {
  ball,
  doubleSided,
  enamel,
  hoop,
  matte,
  MATERIAL,
  paint,
  put,
  roundedBox,
  starPath,
  stick,
  vec,
} from "../scene/parts";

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

/* ---------------- the kid's toys ---------------- */

/** Held near one corner, so it doesn't hide his face. */
export function pillow(scene: THREE.Scene) {
  const HOLD = -0.05;
  const edge = (t: number) => {
    const R = Math.pow(Math.abs(Math.cos(t)) ** 5 + Math.abs(Math.sin(t)) ** 5, -0.2);
    return R * (1 - 0.05 * (1 - Math.min(1, (R - 1) / 0.16)));
  };
  const g = new THREE.SphereGeometry(1, 56, 26);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i);
    const b = p.getZ(i);
    const c = p.getY(i);
    const r = Math.min(1, Math.hypot(a, b));
    const t = Math.atan2(b, a);
    const R = edge(t) * Math.pow(r, 0.86);
    const X = Math.cos(t) * R;
    const Y = Math.sin(t) * R;
    p.setXYZ(
      i,
      X * 0.099 + HOLD,
      0.112 + Y * 0.13,
      Math.sign(c) * Math.pow(Math.max(0, 1 - r ** 2.4), 0.6) * 0.047,
    );
    uv.setXY(i, X * 0.42 + 0.5, Y * 0.42 + 0.5);
  }
  const q = mergeVertices(g.deleteAttribute("normal"), 1e-5);
  q.computeVertexNormals();
  const map = paint(512, 640, (c, w, h) => {
    c.fillStyle = "#fff4df";
    c.fillRect(0, 0, w, h);
    const k = ["#2f56b8", "#f0a030", "#7cc0f3"];
    for (let j = 0; j < 7; j++) {
      for (let i = 0; i < 6; i++) {
        c.fillStyle = k[(i + j * 2) % 3];
        starPath(c, i * 100 + (j % 2) * 50 - 10, j * 104 + 8, (i + j) % 2 ? 25 : 17, 0.48);
        c.fill();
      }
    }
  });
  const rim = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      Array.from({ length: 60 }, (_, i) => {
        const t = (i / 60) * 2 * PI;
        const R = edge(t);
        return vec(Math.cos(t) * R * 0.099 + HOLD, 0.112 + Math.sin(t) * R * 0.13, 0);
      }),
      true,
    ),
    110,
    0.0042,
    7,
    true,
  );

  return new SoftBody(
    scene,
    [
      new THREE.Mesh(q, matte("#fff", { map, roughness: 0.95 })),
      new THREE.Mesh(rim, matte("#2f56b8", { roughness: 0.8 })),
    ],
    0.245,
    190,
    9,
    0.75,
  );
}

export function noodle(scene: THREE.Scene) {
  const g = new THREE.CylinderGeometry(0.0215, 0.0215, 0.5, 20, 28);
  g.translate(0, 0.2, 0);
  const map = paint(
    128,
    128,
    (c) => {
      c.fillStyle = "#8fd14b";
      c.fillRect(0, 0, 128, 128);
      c.strokeStyle = "#fff4df";
      c.lineWidth = 24;
      for (const o of [-128, 0, 128]) {
        c.beginPath();
        c.moveTo(o - 10, 138);
        c.lineTo(o + 138, -10);
        c.stroke();
      }
    },
    [1, 5],
  );
  const hole = paint(64, 64, (c) => {
    c.fillStyle = "#a6e063";
    c.fillRect(0, 0, 64, 64);
    c.fillStyle = "#3f6f1d";
    c.beginPath();
    c.arc(32, 32, 11, 0, 7);
    c.fill();
  });
  const skin = matte("#fff", { map, roughness: 0.9 });
  const end = matte("#fff", { map: hole, roughness: 0.9 });
  return new SoftBody(scene, [new THREE.Mesh(g, [skin, end, end])], 0.45, 150, 6.5, 1.25);
}

export function squeakyHammer() {
  const h = new THREE.Group();
  const yel = enamel("#ffc93c");
  const red = enamel("#ee4b3c");
  put(h, new THREE.CylinderGeometry(0.0105, 0.0125, 0.235, 18), yel, [0, 0.085, 0]);
  put(h, ball, yel, [0, -0.035, 0], [0.0165, 0.012, 0.0165]);
  const head = new THREE.Group();
  head.position.y = 0.205;
  h.add(head);
  put(head, new THREE.CylinderGeometry(0.04, 0.04, 0.092, 30), red, null, 1, [0, 0, PI / 2]);
  for (const x of [-0.027, -0.009, 0.009, 0.027]) {
    put(head, hoop(0.0405, 0.0052), red, [x, 0, 0], 1, [0, PI / 2, 0]);
  }
  const cap = paint(128, 128, (c) => {
    c.fillStyle = "#ffc93c";
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = "#ee4b3c";
    starPath(c, 64, 67, 36, 0.5);
    c.fill();
  });
  for (const s of [-1, 1]) {
    put(
      head,
      new THREE.CylinderGeometry(0.047, 0.047, 0.02, 32),
      [
        yel,
        matte("#fff", { map: cap, roughness: 0.5 }),
        matte("#fff", { map: cap, roughness: 0.5 }),
      ],
      [s * 0.056, 0, 0],
      1,
      [0, 0, (-s * PI) / 2],
    );
  }
  return { group: h, head };
}

/** Two shells and a string. It lives in the room, because it leaves his hand. */
export function yoyo() {
  const g = new THREE.Group();
  const sh = doubleSided(enamel("#23a08d"));
  const f = paint(128, 128, (c) => {
    c.fillStyle = "#ffc93c";
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = "#fff4df";
    starPath(c, 64, 67, 50, 0.5);
    c.fill();
  });
  const reel = new THREE.Group();
  g.add(reel);
  for (const s of [-1, 1]) {
    const q = lathe(
      [
        [0, 0.0045],
        [0.03, 0.0045],
        [0.0375, 0.009],
        [0.0385, 0.015],
        [0.034, 0.0205],
        [0.026, 0.022],
      ],
      36,
    );
    put(reel, q, sh, null, 1, [(s * PI) / 2, 0, 0]);
    put(
      reel,
      new THREE.CylinderGeometry(0.027, 0.027, 0.004, 30),
      [
        MATERIAL.honey,
        matte("#fff", { map: f, roughness: 0.45 }),
        matte("#fff", { map: f, roughness: 0.45 }),
      ],
      [0, 0, s * 0.0215],
      1,
      [PI / 2, 0, 0],
    );
  }
  const red = matte("#e4523f", { roughness: 0.9 });
  return { group: g, reel, string: new THREE.Mesh(stick, red) };
}

const BALLOON_COLOURS = ["#3f9cf5", "#ff6f9f", "#ffb02e"];
export const balloonColour = (i: number) => BALLOON_COLOURS[i % 3];

/** Something thrown whose colour changes from one to the next. */
export interface Thrown {
  group: THREE.Group;
  colour: THREE.Color;
  /** The part that tumbles inside the group. */
  body?: THREE.Group;
}

export function waterBalloon(): Thrown {
  const g = new THREE.Group();
  const m = enamel("#3f9cf5", { roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.93 });
  put(g, ball, m, [0, 0.004, 0], [0.044, 0.048, 0.044]);
  put(g, new THREE.ConeGeometry(0.01, 0.016, 14), m, [0, -0.049, 0]);
  return { group: g, colour: m.color };
}

export function bubbleWand() {
  const g = new THREE.Group();
  const p = enamel("#8d6fe0");
  put(g, new THREE.CylinderGeometry(0.0065, 0.0085, 0.135, 16), p, [0, 0.038, 0]);
  put(g, ball, MATERIAL.honey, [0, -0.033, 0], 0.012);
  put(g, hoop(0.037, 0.0062), p, [0, 0.14, 0]);
  for (let i = 0; i < 8; i++) {
    put(
      g,
      ball,
      p,
      [Math.cos((i * PI) / 4) * 0.044, 0.14 + Math.sin((i * PI) / 4) * 0.044, 0],
      0.0062,
    );
  }
  const film = paint(128, 128, (c) => {
    const r = c.createRadialGradient(50, 46, 4, 64, 64, 62);
    r.addColorStop(0, "rgba(255,255,255,.55)");
    r.addColorStop(0.35, "rgba(160,225,255,.45)");
    r.addColorStop(0.6, "rgba(255,190,235,.55)");
    r.addColorStop(0.82, "rgba(255,240,170,.55)");
    r.addColorStop(1, "rgba(150,230,255,.8)");
    c.fillStyle = r;
    c.fillRect(0, 0, 128, 128);
  });
  const window_ = put(
    g,
    new THREE.CircleGeometry(0.036, 30),
    new THREE.MeshBasicMaterial({
      map: film,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    [0, 0.14, 0],
  );
  window_.castShadow = false;
  return g;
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
    c.font = lettering(600, 60);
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

const PAINT_COLOURS = ["#ff5a36", "#2f8fe0", "#ffc23d", "#35b56a"];
export const paintColour = (i: number) => PAINT_COLOURS[((i % 4) + 4) % 4];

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
