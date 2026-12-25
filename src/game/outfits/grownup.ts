import * as THREE from "three";
import type { GrownupOutfitId, Triple } from "../types";
import { clamp, lerp, PI, smoothstep } from "../math";
import { Cloth } from "../physics/cloth";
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
  vec,
} from "../scene/parts";
import { ClothesFit } from "./clothes-fit";
import { flatShape, type HeadShape } from "./head-shape";
import type { Tailor } from "./tailor";

/*
 * What each outfit adds to the grown-up's own clothes. His half-rim glasses belong to the model, so they stay on in
 * every one of them.
 */

const leather = (colour: string, options?: THREE.MeshStandardMaterialParameters) =>
  matte(colour, { roughness: 0.42, ...options });

/** A strip of rings, each a list of points, joined into a shape. */
function shell(rings: readonly (readonly THREE.Vector3[])[]) {
  const length = rings[0].length;
  const points = rings.flatMap((ring) => ring.flatMap(({ x, y, z }) => [x, y, z]));
  const faces: number[] = [];
  for (let j = 0; j < rings.length; j++) {
    for (let i = 0; i < length - 1; i++) {
      const a = j * length + i;
      const b = ((j + 1) % rings.length) * length + i;
      faces.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  return flatShape(points, faces);
}

/** The top of a hat. It sits on squashed curls. */
const dome = (head: HeadShape, rx: number, ry: number, rz: number, y: number) =>
  new THREE.SphereGeometry(1, 56, 22, 0, 2 * PI, 0, PI / 2)
    .scale(rx, ry, rz)
    .translate(0, y, head.centre[2] - 0.002);

function brim(
  head: HeadShape,
  rx: number,
  rz: number,
  y: number,
  width: (turn: number) => number,
  drop: (turn: number) => number,
  thickness: number,
  from: number,
  to: number,
  segments = 60,
) {
  const ring = (share: number, dy: number) =>
    Array.from({ length: segments + 1 }, (_, i) => {
      const turn = lerp(from, to, i / segments);
      const w = width(turn) * share;
      return vec(
        Math.sin(turn) * (rx + w),
        y + dy - drop(turn) * share,
        head.centre[2] - 0.002 + Math.cos(turn) * (rz + w),
      );
    });
  return shell([
    ring(0, 0),
    ring(0.5, 0.0008),
    ring(1, 0),
    ring(1, -thickness),
    ring(0.5, 0.0008 - thickness),
    ring(0, -thickness),
  ]);
}

/** Where a cape is pinned. It is narrower at the neck, and clear of his legs. */
const shoulders = (width: number, height: number, back: number, forward: number): Triple[] =>
  Array.from({ length: 9 }, (_, i) => {
    const u = (i / 8) * 2 - 1;
    return [width * u, height - 0.02 * u * u, back + forward * u * u];
  });

/** Capes hang on the outside of his clothes, belt included. `low` and `high` are the edges of the belt. */
function behind(t: Tailor, fit: ClothesFit, low: number, high: number, belt: number) {
  const middle = ClothesFit.MIDDLE;
  const gap = (y: number) =>
    0.0055 +
    belt *
      smoothstep(y, low - 0.045, low - 0.012) *
      (1 - smoothstep(y, high + 0.012, high + 0.045));
  return t.hull(
    (point) => {
      let moved = false;
      let z = point.z - middle;
      if (z > -0.004) {
        z = -0.004;
        moved = true;
      }
      if (point.y > 0.262 && point.y < 0.605) {
        const radius = Math.hypot(point.x, z) || 1e-6;
        const wanted = fit.girth(Math.atan2(point.x, z), point.y) + gap(point.y);
        if (radius < wanted) {
          point.x *= wanted / radius;
          z *= wanted / radius;
          moved = true;
        }
      }
      if (moved) point.z = z + middle;
      return moved;
    },
    { hipsUpTo: 0.435, chestFrom: 0.415 },
  );
}

/** A cap with a star. The undersleeves and high socks are dyed. */
function slugger(t: Tailor) {
  const { head } = t;
  const h = t.on("slugger", "Head");
  const navy = "#1d2f6b";
  const map = paint(1024, 320, (c, w, hh) => {
    c.fillStyle = navy;
    c.fillRect(0, 0, w, hh);
    c.strokeStyle = "rgba(255,255,255,.35)";
    c.lineWidth = 3;
    c.setLineDash([9, 7]);
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(((i + 0.5) * w) / 6, 0);
      c.lineTo(((i + 0.5) * w) / 6, hh);
      c.stroke();
    }
    c.setLineDash([]);
    c.translate(w * 0.25, hh * 0.6);
    c.fillStyle = "#fff4df";
    c.strokeStyle = "#d63b2b";
    c.lineWidth = 9;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * PI) / 5 - PI / 2;
      const r = i % 2 ? 24 : 58;
      c[i ? "lineTo" : "moveTo"](Math.cos(a) * r * 0.86, Math.sin(a) * r);
    }
    c.closePath();
    c.stroke();
    c.fill();
  });
  put(
    h,
    dome(head, 0.0725, 0.066, 0.0845, 0.7495),
    doubleSided(matte("#fff", { map, roughness: 0.85 })),
  );
  put(
    h,
    ball,
    matte("#d63b2b", { roughness: 0.8 }),
    [0, 0.8155, head.centre[2] - 0.002],
    [0.007, 0.004, 0.007],
  );
  put(
    h,
    brim(
      head,
      0.0715,
      0.0835,
      0.751,
      (t) => 0.043 * Math.pow(Math.max(0, Math.cos(t * 0.86)), 0.75),
      (t) => 0.007 + 0.014 * Math.sin(t) ** 2,
      0.003,
      -1.12,
      1.12,
    ),
    doubleSided(matte("#d63b2b", { roughness: 0.8 })),
  );
}

/** Hard hat and tool belt. */
function builder(t: Tailor, fit: ClothesFit) {
  const { head } = t;
  const h = t.on("builder", "Head");
  const y = enamel("#ffc31f", { roughness: 0.32 });
  put(h, dome(head, 0.0765, 0.072, 0.0895, 0.75), doubleSided(y));
  put(
    h,
    brim(
      head,
      0.0755,
      0.0885,
      0.752,
      (t) => 0.009 + 0.018 * Math.max(0, Math.cos(t)) ** 3,
      () => 0.004,
      0.0035,
      0,
      2 * PI,
      96,
    ),
    doubleSided(y),
  );
  for (const x of [-0.024, 0, 0.024]) {
    const k = Math.sqrt(1 - (x / 0.0765) ** 2);
    put(
      h,
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          Array.from({ length: 25 }, (_, i) => {
            const a = lerp(0.28, PI - 0.28, i / 24);
            return vec(
              x,
              0.7505 + Math.sin(a) * 0.0725 * k,
              head.centre[2] - 0.002 + Math.cos(a) * 0.09 * k,
            );
          }),
        ),
        40,
        x ? 0.0042 : 0.0056,
        8,
      ),
      y,
    );
  }
  const b = t.on("builder", "Hips");
  const br = leather("#7a4a24", { roughness: 0.65 });
  const dk = leather("#5b3517", { roughness: 0.7 });
  put(b, fit.strap(0.34, 0.3585, 0.0035, 0.0045), br);
  {
    const p = fit.out(0, 0.349, 0.01);
    put(
      b,
      roundedBox(0.026, 0.021, 0.004, 0.002),
      matte("#cfd5de", { roughness: 0.25, metalness: 0.9 }),
      [p.x, p.y, p.z],
    );
    put(b, roundedBox(0.015, 0.011, 0.005, 0.001), br, [p.x, p.y, p.z + 0.0005]);
  }
  for (const [turn, w, l] of [
    [1.12, 0.034, 0.043],
    [-1.12, 0.034, 0.043],
    [1.95, 0.028, 0.034],
    [-1.95, 0.028, 0.034],
  ]) {
    const p = fit.out(turn, 0.342, 0.014);
    const g = new THREE.Group();
    g.position.set(p.x, 0.334, p.z);
    g.rotation.y = turn;
    b.add(g);
    put(g, roundedBox(w, l, 0.02, 0.006), dk);
    put(g, roundedBox(w + 0.003, l * 0.42, 0.0225, 0.005), br, [0, l * 0.31, 0]);
    put(
      g,
      ball,
      matte("#e6b84e", { metalness: 0.8, roughness: 0.3 }),
      [0, l * 0.17, 0.0115],
      [0.0028, 0.0028, 0.0014],
    );
  }
  {
    const p = fit.out(1.12, 0.36, 0.014);
    const g = new THREE.Group();
    g.position.copy(p);
    g.rotation.set(0, 1.12, 0.1);
    b.add(g);
    put(g, roundedBox(0.0065, 0.034, 0.0065, 0.001), matte("#f0a030"), [-0.007, 0.01, 0]);
    put(
      g,
      new THREE.CylinderGeometry(0.003, 0.003, 0.036, 10),
      matte("#d63b2b", { roughness: 0.4 }),
      [0.004, 0.01, 0],
    );
  }
  {
    const p = fit.out(-1.12, 0.36, 0.014);
    const g = new THREE.Group();
    g.position.copy(p);
    g.rotation.set(0, -1.12, -0.06);
    b.add(g);
    put(
      g,
      new THREE.CylinderGeometry(0.0048, 0.0056, 0.03, 14),
      matte("#2f8fe0", { roughness: 0.4 }),
      [0, 0.008, 0],
    );
  }
}

/** Popped collar, belt, sleeves and gloves. */
function biker(t: Tailor, fit: ClothesFit) {
  const lh = leather("#2c2f3a");
  const nk = t.on("biker", "Spine2");
  const collar = (up: number, push: number) =>
    Array.from({ length: 61 }, (_, i) => {
      const turn = lerp(0.62, 2 * PI - 0.62, i / 60);
      const x = Math.sin(turn) * (0.0425 + push);
      const z = -0.0152 + Math.cos(turn) * ((Math.cos(turn) > 0 ? 0.0405 : 0.0385) + push);
      const y = 0.6034 - 0.33 * z;
      const u = Math.min(1, Math.min(i, 60 - i) / 7);
      return vec(x, y + lerp(0.001, up, u), z);
    });
  put(
    nk,
    shell([
      collar(-0.004, 0.0015),
      collar(0.024, 0.0125),
      collar(0.0245, 0.0155),
      collar(-0.004, 0.006),
    ]),
    doubleSided(lh),
  );
  fit.sleeves(
    "biker",
    0.186,
    (s) => lerp(0.03, 0.025, clamp((s - 0.105) / 0.08, 0, 1)),
    doubleSided(lh),
  );
  const zip = matte("#cfd5de", { metalness: 0.9, roughness: 0.3 });
  for (const s of [-1, 1]) {
    fit.cuff("biker", s, 0.179, 0.1885, 0.0262, 0.0256, doubleSided(leather("#15171d")));
  }
  const b = t.on("biker", "Hips");
  put(b, fit.strap(0.3275, 0.3385, 0.003, 0.004), leather("#14161c"));
  const p = fit.out(0, 0.333, 0.0085);
  put(b, roundedBox(0.026, 0.013, 0.004, 0.002), zip, [p.x, p.y, p.z]);
  for (let i = 0; i < 22; i++) {
    const turn = ((i + 0.5) / 22) * 2 * PI;
    if (Math.abs(Math.sin(turn / 2)) < 0.16) continue;
    const q = fit.out(turn, 0.333, 0.008);
    put(b, ball, zip, [q.x, q.y, q.z], [0.0022, 0.0022, 0.0022]);
  }
}

/** Cape, gauntlets, boot tops and belt. The bolt on his chest is dyed. */
function captain(t: Tailor, fit: ClothesFit) {
  const gold = doubleSided(enamel("#ffc23d"));
  const map = paint(256, 256, (c) => {
    c.fillStyle = "#e2543f";
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = "#ffc23d";
    c.fillRect(0, 234, 256, 22);
  });
  t.hang(
    "captain",
    new Cloth(t.scene, 9, 11, shoulders(0.074, 0.612, -0.069, 0.044), {
      length: 0.38,
      flare: 1.75,
      stiffness: 0.6,
      material: doubleSided(matte("#fff", { map, roughness: 0.72 })),
    }),
    t.chest,
    behind(t, fit, 0.33, 0.345, 0.0075),
  );
  for (const s of [-1, 1]) {
    fit.cuff("captain", s, 0.158, 0.194, 0.0285, 0.0205, gold);
    const g = t.on("captain", s > 0 ? "LeftLeg" : "RightLeg");
    put(g, new THREE.CylinderGeometry(0.0385, 0.0345, 0.018, 32, 1, true), gold, [
      s * 0.0418,
      0.116,
      -0.0085,
    ]);
  }
  for (const s of [-1, 1]) {
    put(t.on("captain", "Spine2"), ball, gold, [s * 0.047, 0.603, 0.012], [0.0085, 0.0085, 0.0055]);
  }
  const b = t.on("captain", "Hips");
  put(b, fit.strap(0.33, 0.345, 0.0025, 0.004), gold);
  const p = fit.out(0, 0.3375, 0.0075);
  put(
    b,
    new THREE.CylinderGeometry(0.0125, 0.0125, 0.005, 6),
    enamel("#e2543f"),
    [p.x, p.y, p.z],
    1,
    [PI / 2, 0, 0],
  );
}

/** Helmet with a clear visor, so the glasses show, neck ring and air pack. */
function astro(t: Tailor, fit: ClothesFit) {
  const wh = enamel("#f3f5f8");
  const or = enamel("#f28a2e");
  const gy = matte("#7f8aa0", { roughness: 0.5 });
  const h = t.on("astro", "Head");
  const cy = 0.73;
  const cz = -0.007;
  const RR = 0.118;
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#dff1ff",
    transparent: true,
    opacity: 0.14,
    roughness: 0.03,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.2,
    depthWrite: false,
  });
  const s = put(h, new THREE.SphereGeometry(RR, 48, 32), glass, [0, cy, cz]);
  s.castShadow = s.receiveShadow = false;
  s.renderOrder = 4;
  const shine = paint(256, 256, (c) => {
    c.lineCap = "round";
    c.strokeStyle = "rgba(255,255,255,.85)";
    c.lineWidth = 10;
    c.beginPath();
    c.arc(128, 128, 102, 3.65, 4.4);
    c.stroke();
    c.beginPath();
    c.arc(128, 128, 102, 4.62, 4.74);
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,.45)";
    c.lineWidth = 7;
    c.beginPath();
    c.arc(128, 128, 104, 0.45, 1.1);
    c.stroke();
  });
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: shine, transparent: true, depthWrite: false }),
  );
  sp.position.set(0, cy, cz);
  sp.scale.setScalar(RR * 2.015);
  sp.renderOrder = 5;
  h.add(sp);
  put(
    h,
    new THREE.TorusGeometry(0.0715, 0.011, 14, 48),
    wh,
    [0, 0.6265, -0.012],
    [1, 1, 1.2],
    [PI / 2, 0, 0],
  );
  put(h, new THREE.TorusGeometry(0.075, 0.005, 10, 48), or, [0, 0.639, -0.011], 1, [PI / 2, 0, 0]);
  for (const s of [-1, 1]) {
    put(h, new THREE.CylinderGeometry(0.02, 0.02, 0.015, 24), or, [s * 0.1185, cy, cz], 1, [
      0,
      0,
      PI / 2,
    ]);
    put(h, new THREE.CylinderGeometry(0.0125, 0.0125, 0.021, 20), wh, [s * 0.1195, cy, cz], 1, [
      0,
      0,
      PI / 2,
    ]);
  }
  put(h, stick, gy, [0.1185, 0.742, cz], [0.002, 0.05, 0.002]);
  const light = new THREE.MeshStandardMaterial({ color: "#ff5a3c", emissive: "#ff3a1c" });
  put(h, ball, light, [0.1185, 0.795, cz], 0.006);
  const b = t.on("astro", "Spine2");
  put(b, roundedBox(0.124, 0.165, 0.056, 0.02), wh, [0, 0.492, -0.0915]);
  put(b, roundedBox(0.096, 0.034, 0.012, 0.006), or, [0, 0.535, -0.1195]);
  for (const s of [-1, 1]) {
    put(b, new THREE.CapsuleGeometry(0.0185, 0.095, 6, 16), gy, [s * 0.033, 0.466, -0.1205]);
    put(
      b,
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          vec(s * 0.044, 0.556, -0.09),
          vec(s * 0.052, 0.612, -0.064),
          vec(s * 0.053, 0.62, -0.02),
          vec(s * 0.049, 0.596, 0.026),
          vec(s * 0.043, 0.556, 0.0445),
          vec(s * 0.04, 0.524, 0.0455),
        ]),
        36,
        0.0058,
        10,
      ),
      gy,
    );
    put(b, ball, or, [s * 0.04, 0.521, 0.045], [0.0085, 0.0085, 0.0065]);
  }
  const puffy = doubleSided(matte("#eceff4", { roughness: 0.7 }));
  fit.sleeves(
    "astro",
    0.184,
    (along) => 0.0335 + 0.0016 * Math.sin(along * 520) - 0.03 * Math.max(0, along - 0.13),
    puffy,
  );
  for (const s of [-1, 1]) {
    fit.cuff("astro", s, 0.176, 0.19, 0.0318, 0.03, doubleSided(or));
    fit.cuff("astro", s, 0.1, 0.107, 0.0372, 0.0368, doubleSided(or));
  }
  const bl = t.on("astro", "Hips");
  put(bl, fit.strap(0.329, 0.342, 0.003, 0.0045), gy);
  const p = fit.out(0, 0.3355, 0.0085);
  put(bl, roundedBox(0.024, 0.017, 0.006, 0.003), or, [p.x, p.y, p.z]);
  t.everyFrame("astro", () => {
    light.emissiveIntensity = t.wearer.clock % 1.2 < 0.6 ? 1.6 : 0.1;
  });
}

/** Satin robe, rolled hood and the belt. */
function champ(t: Tailor, fit: ClothesFit) {
  const red = "#b3182e";
  const sat = doubleSided(matte(red, { roughness: 0.36 }));
  const gold = doubleSided(matte("#ffc531", { metalness: 0.88, roughness: 0.24 }));
  const nk = t.on("champ", "Spine2");
  fit.sleeves("champ", 0.172, (s) => lerp(0.0325, 0.041, clamp((s - 0.1) / 0.07, 0, 1)), sat);
  const hood = (up: number, push: number) =>
    Array.from({ length: 61 }, (_, i) => {
      const turn = lerp(0.8, 2 * PI - 0.8, i / 60);
      const b = Math.max(0, -Math.cos(turn)) ** 1.5;
      const x = Math.sin(turn) * (0.046 + push);
      const z = -0.0152 + Math.cos(turn) * (0.043 + push + (Math.cos(turn) < 0 ? 0.012 * b : 0));
      const u = Math.min(1, Math.min(i, 60 - i) / 9);
      return vec(x, 0.6034 - 0.33 * z + lerp(0, up, u) - 0.02 * b * (push > 0.02 ? 1 : 0.3), z);
    });
  put(
    nk,
    shell([
      hood(-0.004, 0.0015),
      hood(0.013, 0.0045),
      hood(0.019, 0.013),
      hood(0.012, 0.023),
      hood(-0.008, 0.029),
      hood(-0.018, 0.019),
    ]),
    sat,
  );
  const map = paint(256, 256, (c) => {
    c.fillStyle = red;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = "#ffc23d";
    c.fillRect(0, 228, 256, 28);
    c.fillRect(0, 0, 10, 256);
    c.fillRect(246, 0, 10, 256);
    c.translate(128, 112);
    c.scale(1.12, 0.66);
    c.strokeStyle = "#ffc23d";
    c.lineWidth = 9;
    for (const k of [-1, 1]) {
      c.beginPath();
      c.ellipse(36 * k, -24, 19, 24, 0, 0, 7);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(-41, -58);
    c.lineTo(41, -58);
    c.quadraticCurveTo(40, 8, 9, 18);
    c.lineTo(9, 36);
    c.lineTo(25, 45);
    c.lineTo(25, 60);
    c.lineTo(-25, 60);
    c.lineTo(-25, 45);
    c.lineTo(-9, 36);
    c.lineTo(-9, 18);
    c.quadraticCurveTo(-40, 8, -41, -58);
    c.closePath();
    c.fill();
    c.fillStyle = "#e09a1c";
    c.fillRect(-41, -50, 82, 6);
    c.fillRect(-25, 49, 50, 5);
  });
  t.hang(
    "champ",
    new Cloth(t.scene, 9, 9, shoulders(0.068, 0.584, -0.0745, 0.034), {
      length: 0.295,
      flare: 1.5,
      stiffness: 0.6,
      material: doubleSided(matte("#fff", { map, roughness: 0.36 })),
    }),
    t.chest,
    behind(t, fit, 0.342, 0.368, 0.0125),
  );
  const b = t.on("champ", "Hips");
  put(b, fit.strap(0.342, 0.368, 0.0045, 0.005), leather("#15161c"));
  const plate = (turn: number, r: number, sx: number) => {
    const p = fit.out(turn, 0.355, 0.0125);
    const g = new THREE.Group();
    g.position.copy(p);
    g.rotation.y = turn;
    b.add(g);
    put(
      g,
      new THREE.CylinderGeometry(r, r * 1.04, 0.0045, 40),
      gold,
      null,
      [sx, 1, 1],
      [PI / 2, 0, 0],
    );
    put(g, hoop(r * 0.8, r * 0.055), gold, [0, 0, 0.0028], [sx, 1, 1]);
    return g;
  };
  const c0 = plate(0, 0.0285, 1.18);
  const st = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * PI) / 5 + PI / 2;
    const r = i % 2 ? 0.0072 : 0.0165;
    st[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  put(
    c0,
    new THREE.ExtrudeGeometry(st, {
      depth: 0.0022,
      bevelEnabled: true,
      bevelSize: 0.0008,
      bevelThickness: 0.0008,
      bevelSegments: 2,
    }),
    enamel("#2453c4"),
    [0, 0, 0.0024],
  );
  for (const s of [-1, 1]) {
    const p = plate(s * 0.95, 0.0165, 1);
    put(p, ball, enamel(s > 0 ? "#e23b3b" : "#35a08c"), [0, 0, 0.003], [0.0068, 0.0068, 0.0035]);
  }
}

const OUTFITS: Partial<Record<GrownupOutfitId, (t: Tailor, fit: ClothesFit) => void>> = {
  slugger,
  builder,
  biker,
  captain,
  astro,
  champ,
};

export function makeGrownupOutfits(t: Tailor) {
  const fit = new ClothesFit(t);
  for (const make of Object.values(OUTFITS)) make(t, fit);
}
