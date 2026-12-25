import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { KidOutfitId, Triple } from "../types";
import { clamp, ease, lerp, PI } from "../math";
import { Cloth } from "../physics/cloth";
import { SoftBody } from "../physics/soft-body";
import {
  ball,
  doubleSided,
  enamel,
  matte,
  paint,
  put,
  roundedBox,
  stick,
  UP,
  vec,
} from "../scene/parts";
import type { Tailor } from "./tailor";

/* What each outfit adds to the kid's own clothes: hats, capes, wings and tails. */

const fabric = (colour: string) => doubleSided(matte(colour, { roughness: 0.85 }));

/** Headband with two tails, belt knot with two ends. */
function dojo(t: Tailor) {
  const { head } = t;
  const red = "#e23b3b";
  const h = t.on("dojo", "Head");
  const height = (turn: number) => 0.672 + 0.01 * Math.cos(turn);
  put(
    h,
    head.band(
      (turn) => height(turn) - 0.0095,
      (turn) => height(turn) + 0.0095,
      0.0035,
      0.003,
    ),
    fabric(red),
  );
  const k = head.atHeight(PI, 0.662, 0.006);
  put(h, ball, matte(red, { roughness: 0.85 }), [k.x, k.y, k.z], [0.013, 0.011, 0.009]);
  for (const s of [-1, 1]) {
    t.hang(
      "dojo",
      new Cloth(
        t.scene,
        2,
        7,
        [
          [k.x + s * 0.004, k.y + 0.007, k.z - 0.003],
          [k.x + s * 0.018, k.y - 0.004, k.z - 0.003],
        ],
        { length: 0.15, flare: 1.25, material: fabric(red), drag: 0.975 },
      ),
      t.skull,
    );
  }
  const b = t.on("dojo", "Spine");
  const blk = "#1b2138";
  put(
    b,
    roundedBox(0.03, 0.022, 0.018, 0.007),
    matte(blk, { roughness: 0.8 }),
    [0, 0.337, 0.052],
    1,
    [0, 0, 0.12],
  );
  for (const s of [-1, 1]) {
    t.hang(
      "dojo",
      new Cloth(
        t.scene,
        2,
        5,
        [
          [s * 0.004, 0.334, 0.056],
          [s * 0.021, 0.329, 0.055],
        ],
        { length: 0.085, flare: 1.1, material: fabric(blk) },
      ),
      t.belly,
    );
  }
}

/** Feelers on a hairband, four wings. */
function bee(t: Tailor) {
  const { head } = t;
  const root = vec();
  const direction = vec();
  const palm = vec();
  const dk = "#2a2130";
  const h = t.on("bee", "Head");
  const arc = new THREE.CatmullRomCurve3(
    Array.from({ length: 25 }, (_, i) => {
      const a = -1.62 + (3.24 * i) / 24;
      return head.at(a < 0 ? -PI / 2 - 0.12 : PI / 2 + 0.12, Math.abs(a), 0.0035);
    }),
  );
  put(h, new THREE.TubeGeometry(arc, 60, 0.0058, 8), matte(dk, { roughness: 0.6 }));
  for (const s of [-1, 1]) {
    const g = new THREE.CylinderGeometry(0.0034, 0.0042, 0.085, 8, 10);
    g.translate(0, 0.0425, 0);
    const f = new SoftBody(t.scene, [new THREE.Mesh(g, matte(dk))], 0.085, 120, 4.5, 0.9);
    const tip = t.add("bee", put(t.scene, ball, matte("#ffbf2e", { roughness: 1 }), null, 0.0165));
    const base = head.at(s * (PI / 2 + 0.12), 0.3, 0.002);
    const up = vec(s * 0.42, 0.86, 0.3).normalize();
    const sz = vec(0, 0, 1);
    t.soft("bee", f);
    t.everyFrame("bee", (dt) => {
      const m = t.skull();
      root.copy(base).applyMatrix4(m);
      direction.copy(up).transformDirection(m);
      palm.copy(sz).transformDirection(m);
      f.update(root, direction, palm, dt);
      tip.position.copy(f.pointAt(1));
    });
  }
  const w = t.on("bee", "Spine2");
  const W: [THREE.Group, number][] = [];
  const pic = paint(256, 160, (c) => {
    const g = c.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, "rgba(170,220,250,.95)");
    g.addColorStop(1, "rgba(236,250,255,.80)");
    const o = () => {
      c.beginPath();
      c.moveTo(6, 92);
      c.bezierCurveTo(60, -14, 222, -12, 246, 62);
      c.bezierCurveTo(254, 130, 110, 158, 6, 92);
      c.closePath();
    };
    o();
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = "#5f9fd0";
    c.lineWidth = 7;
    c.stroke();
    c.lineWidth = 3.5;
    for (const [x, y] of [
      [214, 40],
      [222, 78],
      [176, 112],
    ]) {
      c.beginPath();
      c.moveTo(10, 90);
      c.quadraticCurveTo(x * 0.5, y * 0.7 + 22, x, y);
      c.stroke();
    }
  });
  const wm = new THREE.MeshStandardMaterial({
    map: pic,
    transparent: true,
    roughness: 0.25,
    side: THREE.DoubleSide,
    alphaTest: 0.05,
    depthWrite: false,
  });
  for (const s of [-1, 1]) {
    for (const [L, k, a] of [
      [0.175, 0.112, 0.46],
      [0.122, 0.08, -0.36],
    ]) {
      const g = new THREE.Group();
      g.position.set(s * 0.01, 0.437, -0.072);
      w.add(g);
      const q = new THREE.PlaneGeometry(L, k);
      q.translate(L / 2, -k * 0.08, 0);
      const m = put(g, q, wm, null, [s, 1, 1], [0, 0, s * a]);
      m.castShadow = false;
      W.push([g, s]);
    }
  }
  t.everyFrame("bee", () => {
    const fast = t.wearer.lively;
    const angle =
      0.72 + (fast ? 0.42 * Math.sin(t.wearer.clock * 62) : 0.1 * Math.sin(t.wearer.clock * 5));
    for (const [g, s] of W) g.rotation.y = s * angle;
  });
}

/** A hood with teeth and eyes, spikes down the back, a tail. */
function dino(t: Tailor) {
  const { head } = t;
  const gr = matte("#4fae4a", { roughness: 0.9 });
  const dk = matte("#2f8238", { roughness: 0.9 });
  const or = matte("#f59b2f", { roughness: 0.8 });
  const h = t.on("dino", "Head");
  const n = 64;
  const m = 26;
  const v: number[] = [];
  const ix: number[] = [];
  const low = (turn: number) => {
    const a = Math.abs(((turn + PI) % (2 * PI)) - PI);
    return lerp(1.1, 2.06, ease.inOut(clamp((a - 0.55) / 0.8, 0, 1)));
  };
  for (let i = 0; i <= m; i++) {
    for (let j = 0; j <= n; j++) {
      const turn = (j / n) * 2 * PI;
      const f = (low(turn) * i) / m;
      const p = head.at(turn, Math.max(0.001, f), 0.0075 + 0.0035 * Math.sin((PI * i) / m));
      v.push(p.x, p.y, p.z);
      if (i < m && j < n) {
        const a = i * (n + 1) + j;
        ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
      }
    }
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(ix);
  g = mergeVertices(g, 1e-5);
  g.computeVertexNormals();
  put(h, g, doubleSided(gr));
  put(
    h,
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(
        Array.from({ length: 48 }, (_, j) => {
          const turn = (j / 48) * 2 * PI;
          return head.at(turn, low(turn), 0.0075);
        }),
        true,
      ),
      120,
      0.0062,
      8,
      true,
    ),
    dk,
  );
  for (let i = 0; i < 9; i++) {
    const turn = (i - 4) * 0.165;
    const p = head.at(turn, low(turn) + 0.02, 0.009);
    const q = put(h, new THREE.ConeGeometry(0.0072, 0.017, 10), matte("#fffaf0"), [
      p.x,
      p.y - 0.009,
      p.z,
    ]);
    q.rotation.x = PI - 0.12;
    q.rotation.z = turn * 0.2;
  }
  for (const s of [-1, 1]) {
    const p = head.at(s * 0.6, 0.7, 0.004);
    put(h, ball, gr, [p.x, p.y, p.z], 0.0255);
    const e = vec(s * 0.42, 0.3, 0.86).normalize();
    put(
      h,
      ball,
      matte("#fff", { roughness: 0.3 }),
      [p.x + e.x * 0.0085, p.y + e.y * 0.0085, p.z + e.z * 0.0085],
      0.0205,
    );
    put(
      h,
      ball,
      matte("#17202e", { roughness: 0.2 }),
      [p.x + e.x * 0.0215, p.y + e.y * 0.0215, p.z + e.z * 0.0215],
      0.0098,
    );
    put(
      h,
      ball,
      matte("#fff", { roughness: 0.2 }),
      [p.x + e.x * 0.029, p.y + e.y * 0.029 + 0.004, p.z + e.z * 0.029],
      0.003,
    );
    const q = head.at(s * 0.16, 0.96, 0.0095);
    put(h, ball, dk, [q.x, q.y, q.z], [0.0048, 0.0036, 0.003]);
  }
  const spike = (
    par: THREE.Object3D,
    p: THREE.Vector3,
    dir: THREE.Vector3,
    r: number,
    l: number,
  ) => {
    const c = put(par, new THREE.ConeGeometry(r, l, 16), or, [
      p.x + dir.x * l * 0.32,
      p.y + dir.y * l * 0.32,
      p.z + dir.z * l * 0.32,
    ]);
    c.quaternion.setFromUnitVectors(UP, dir);
    c.scale.x = 0.55;
  };
  for (const f of [0.05, 0.55, 1.05, 1.55]) {
    spike(h, head.at(PI, f, 0.004), vec(0, Math.cos(f), -Math.sin(f)).normalize(), 0.022, 0.04);
  }
  const b = t.on("dino", "Spine2");
  spike(b, vec(0, 0.492, -0.1), vec(0, 0.25, -1).normalize(), 0.021, 0.036);
  spike(b, vec(0, 0.44, -0.064), vec(0, 0.2, -1).normalize(), 0.02, 0.034);
  const b2 = t.on("dino", "Spine");
  spike(b2, vec(0, 0.388, -0.061), vec(0, 0.15, -1).normalize(), 0.018, 0.03);
  const tg = new THREE.CylinderGeometry(0.007, 0.036, 0.23, 22, 20);
  tg.translate(0, 0.105, 0);
  const end = new THREE.SphereGeometry(0.0072, 14, 8);
  end.translate(0, 0.22, 0);
  const cones = [0.05, 0.1, 0.145, 0.185].map((y, i) => {
    const c = new THREE.ConeGeometry(0.013 - 0.002 * i, 0.026 - 0.003 * i, 10);
    c.rotateX(-PI / 2);
    c.translate(0, y, -(0.036 - (0.029 * (y + 0.01)) / 0.23) - 0.006);
    return new THREE.Mesh(c, or);
  });
  const tail = new SoftBody(
    t.scene,
    [new THREE.Mesh(tg, gr), new THREE.Mesh(end, gr), ...cones],
    0.22,
    70,
    5,
    1.6,
  );
  t.soft("dino", tail);
  const root = vec();
  const along = vec();
  const side = vec();
  const goal = vec();
  const o = vec(0, 0.322, -0.05);
  const dir = vec(0, -0.42, -0.91).normalize();
  const aim = vec(0, 0.62, -0.78).normalize();
  const up = vec(0, -0.91, 0.42).normalize();
  t.everyFrame("dino", (dt) => {
    const M = t.hips();
    root.copy(o).applyMatrix4(M);
    along.copy(dir).transformDirection(M);
    side.copy(up).transformDirection(M);
    goal.copy(aim).transformDirection(M);
    goal.x += 0.16 * Math.sin(t.wearer.clock * 2.4);
    goal.z += 0.16 * Math.cos(t.wearer.clock * 2.4);
    tail.update(root, along, side, dt, 1, goal.normalize());
  });
}

/** Where a cape is pinned: a row of points across his back, round towards his shoulders. */
const shoulders = (width: number, height: number, back: number): Triple[] =>
  Array.from({ length: 9 }, (_, i) => {
    const u = (i / 8) * 2 - 1;
    return [width * u, height + 0.03 * u * u, back + 0.058 * u * u];
  });

/** Capes stay this far behind the middle of his body. */
const behindHim = (t: Tailor) =>
  t.hull(
    (point) => {
      if (point.z <= -0.042) return false;
      point.z = -0.042;
      return true;
    },
    { hipsUpTo: 0.37, chestFrom: 0.36 },
  );

/** A cape. The eye mask and the star are dyed. */
function hero(t: Tailor) {
  const map = paint(256, 256, (c) => {
    c.fillStyle = "#ffc23d";
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = "#f0a030";
    c.fillRect(0, 228, 256, 28);
  });
  t.hang(
    "hero",
    new Cloth(t.scene, 9, 10, shoulders(0.098, 0.478, -0.106), {
      length: 0.3,
      flare: 1.65,
      material: doubleSided(matte("#fff", { map, roughness: 0.75 })),
    }),
    t.chest,
    behindHim(t),
  );
}

/** A royal cape and a crown. */
function king(t: Tailor) {
  const { head } = t;
  const map = paint(512, 512, (c) => {
    c.fillStyle = "#c2243f";
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = "#fff6e6";
    c.fillRect(0, 424, 512, 88);
    c.fillRect(0, 0, 46, 512);
    c.fillRect(466, 0, 46, 512);
    c.fillStyle = "#22202c";
    for (const [a, b] of [
      ...Array.from({ length: 9 }, (_, i) => [60 + i * 50, 446 + (i % 2) * 32]),
      ...Array.from({ length: 8 }, (_, i) => [23, 24 + i * 52]),
      ...Array.from({ length: 8 }, (_, i) => [489, 24 + i * 52]),
    ]) {
      c.beginPath();
      c.ellipse(a, b, 5, 12, 0, 0, 7);
      c.fill();
    }
  });
  t.hang(
    "king",
    new Cloth(t.scene, 9, 10, shoulders(0.1, 0.482, -0.106), {
      length: 0.325,
      flare: 1.7,
      material: doubleSided(matte("#fff", { map, roughness: 0.9 })),
    }),
    t.chest,
    behindHim(t),
  );
  /* crown */
  const gold = doubleSided(matte("#ffc531", { metalness: 0.88, roughness: 0.24 }));
  const h = t.on("king", "Head");
  const y0 = 0.708;
  put(
    h,
    head.band(
      () => y0,
      (t) => y0 + 0.016 + 0.032 * Math.pow(Math.abs(Math.cos(t * 3.5)), 1.6),
      0.004,
      0.0035,
      0.22,
      140,
    ),
    gold,
  );
  put(
    h,
    head.band(
      () => y0 - 0.002,
      () => y0 + 0.006,
      0.0065,
      0.006,
    ),
    gold,
  );
  for (let i = 0; i < 7; i++) {
    const t = (i * 2 * PI) / 7;
    const p = head.atHeight(t, y0 + 0.004, 0.004);
    const o = vec(Math.sin(t), 0, Math.cos(t));
    put(
      h,
      ball,
      gold,
      [
        p.x * 0.97 + o.x * 0.0135,
        y0 + 0.052,
        (p.z - head.centre[2]) * 0.97 + head.centre[2] + o.z * 0.0135,
      ],
      0.0062,
    );
    const q = head.atHeight(t + PI / 7, y0 + 0.012, 0.0055);
    put(h, ball, enamel(["#e23b3b", "#2f8fe0", "#35a08c"][i % 3]), [q.x, y0 + 0.013, q.z], 0.0052);
  }
}

/** Helmet, neck ring and air pack. */
function moon(t: Tailor) {
  const wh = enamel("#f3f5f8");
  const or = enamel("#f28a2e");
  const gy = matte("#7f8aa0", { roughness: 0.5 });
  const h = t.on("moon", "Head");
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#dff1ff",
    transparent: true,
    opacity: 0.17,
    roughness: 0.03,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.2,
    depthWrite: false,
  });
  const s = put(h, new THREE.SphereGeometry(0.1365, 48, 32), glass, [0, 0.652, -0.008]);
  s.castShadow = false;
  s.receiveShadow = false;
  s.renderOrder = 4;
  const shine = paint(256, 256, (c) => {
    c.lineCap = "round";
    c.strokeStyle = "rgba(255,255,255,.85)";
    c.lineWidth = 11;
    c.beginPath();
    c.arc(128, 128, 100, 3.65, 4.4);
    c.stroke();
    c.beginPath();
    c.arc(128, 128, 100, 4.62, 4.74);
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,.45)";
    c.lineWidth = 7;
    c.beginPath();
    c.arc(128, 128, 102, 0.45, 1.1);
    c.stroke();
  });
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: shine, transparent: true, depthWrite: false }),
  );
  sp.position.set(0, 0.652, -0.008);
  sp.scale.setScalar(0.275);
  sp.renderOrder = 5;
  h.add(sp);
  put(
    h,
    new THREE.TorusGeometry(0.094, 0.0125, 14, 48),
    wh,
    [0, 0.545, -0.008],
    [1, 1, 1.25],
    [PI / 2, 0, 0],
  );
  put(h, new THREE.TorusGeometry(0.097, 0.0055, 10, 48), or, [0, 0.558, -0.008], 1, [PI / 2, 0, 0]);
  for (const s of [-1, 1]) {
    put(h, new THREE.CylinderGeometry(0.021, 0.021, 0.016, 24), or, [s * 0.137, 0.655, -0.008], 1, [
      0,
      0,
      PI / 2,
    ]);
    put(h, new THREE.CylinderGeometry(0.013, 0.013, 0.022, 20), wh, [s * 0.138, 0.655, -0.008], 1, [
      0,
      0,
      PI / 2,
    ]);
  }
  put(h, stick, gy, [0.137, 0.668, -0.008], [0.0022, 0.052, 0.0022]);
  const light = new THREE.MeshStandardMaterial({ color: "#ff5a3c", emissive: "#ff3a1c" });
  put(h, ball, light, [0.137, 0.724, -0.008], 0.0065);
  const b = t.on("moon", "Spine2");
  put(b, roundedBox(0.128, 0.15, 0.055, 0.02), wh, [0, 0.398, -0.094]);
  put(b, roundedBox(0.1, 0.034, 0.012, 0.006), or, [0, 0.436, -0.121]);
  for (const s of [-1, 1]) {
    put(b, new THREE.CapsuleGeometry(0.019, 0.085, 6, 16), gy, [s * 0.034, 0.375, -0.122]);
    put(
      b,
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          vec(s * 0.05, 0.465, -0.085),
          vec(s * 0.082, 0.492, -0.07),
          vec(s * 0.094, 0.48, -0.03),
          vec(s * 0.07, 0.452, 0.03),
        ]),
        24,
        0.0062,
        8,
      ),
      gy,
    );
  }
  t.everyFrame("moon", () => {
    light.emissiveIntensity = t.wearer.clock % 1.2 < 0.6 ? 1.6 : 0.1;
  });
}

const OUTFITS: Partial<Record<KidOutfitId, (t: Tailor) => void>> = {
  dojo,
  bee,
  dino,
  hero,
  king,
  moon,
};

export function makeKidOutfits(t: Tailor) {
  for (const make of Object.values(OUTFITS)) make(t);
}
