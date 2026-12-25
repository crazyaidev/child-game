import * as THREE from "three";
import { lerp, PI } from "../../math";
import { Random } from "../../sim/random";
import { Falling, leafPicture, Mist } from "../air";
import { lettering } from "../lettering";
import { Masonry, repeat, type Placed } from "../masonry";
import { matte, paint } from "../parts";
import { horizon, type Place } from "../place";
import { relief, slabs, stone, weather } from "../surfaces";

type Spot = Omit<Placed, "picture"> & { tint: string };

/** A clearing in a bamboo grove, with the sun coming through from the left. */
export function buildBamboo(): Place {
  const group = new THREE.Group();
  const dapples = new Dapples();
  group.add(ground(), dapples.mesh, rock(), horizon(depths(), 15, 8.5, -1.2, 3));
  const grove = new Grove();
  group.add(grove.group);
  const shafts = new Shafts();
  group.add(shafts.group);
  const mist = new Mist("#e6f0cf", [
    { at: [-4, 0.5, -5.4], size: [10, 1.8], thick: 0.5 },
    { at: [4, 0.3, -6.4], size: [11, 1.6], thick: 0.5 },
    { at: [0, 1.6, -9], size: [16, 3.4], thick: 0.45 },
  ]);
  const leaves = new Falling(
    70,
    leafPicture(),
    ["#b9b84f", "#8fa648", "#d3c36a", "#6f9440"],
    { wide: 8.5, high: 2.8, near: 1.2, far: -3.6 },
    0.085,
  );
  group.add(mist.group, leaves.mesh);

  return {
    group,
    says: "A clearing in a bamboo grove",
    dust: "#d8cfa8",
    light: {
      sky: "#c4d1a8",
      haze: "#bccca2",
      hazeFrom: 1.6,
      hazeTo: 10,
      sun: { colour: "#ffeebc", strength: 3.4, from: [-3.4, 4.2, 1.9] },
      fill: { colour: "#d8e6d2", strength: 0.7, from: [2.6, 1.4, 3] },
      rim: { colour: "#fff4cc", strength: 2.2, from: [-1, 3.6, -2.3] },
      around: { above: "#d3deba", level: "#c3cfae", below: "#77734f", strength: 0.62 },
      exposure: 1,
    },
    move(clock, wind, seconds) {
      grove.move(clock, wind);
      shafts.move(clock);
      dapples.move(clock, wind);
      mist.move(clock);
      leaves.move(clock, wind, seconds);
    },
  };
}

/** Trodden earth with a ring of old flagstones, and a floor of dry leaves round it. */
function ground() {
  const work = new Masonry();
  const flags = slabs({
    rows: 5,
    columns: 6,
    hue: 62,
    saturation: 9,
    light: 47,
    varies: 6,
    joint: "rgb(52 66 30/.9)",
  });
  const litter = relief(
    1024,
    1024,
    (g, w, h) => {
      g.fillStyle = "#6d6a3c";
      g.fillRect(0, 0, w, h);
      weather(g, 0.4, { cells: 5, octaves: 6, seed: 31 });
      const { next } = new Random(12);
      for (let i = 0; i < 2600; i++) {
        const angle = next() * PI;
        const length = 12 + next() * 26;
        g.strokeStyle = `hsl(${48 + next() * 40} ${26 + next() * 26}% ${26 + next() * 34}%/.8)`;
        g.lineWidth = 2 + next() * 3;
        const x = next() * w;
        const y = next() * h;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(
          x + Math.cos(angle) * length * 0.5 + 3,
          y + Math.sin(angle) * length * 0.5,
          x + Math.cos(angle) * length,
          y + Math.sin(angle) * length,
        );
        g.stroke();
      }
    },
    (g, w, h) => {
      g.fillStyle = "#777";
      g.fillRect(0, 0, w, h);
      weather(g, 0.8, { cells: 20, octaves: 4, seed: 32 });
    },
    { roughness: 1, bumpScale: 3 },
  );
  work.box(litter, [26, 0.2, 14], [0, -0.13, -4], { picture: 2.6 });
  work.box(flags, [6.6, 0.1, 2.3], [0, -0.05, 0.05], { picture: 2.4 });
  // the edge has sunk and broken
  const { next } = new Random(41);
  const old = stone(64, 10, 42, 3);
  for (let i = 0; i < 44; i++) {
    const back = i % 2 === 0;
    const x = lerp(-3.5, 3.5, next());
    work.box(
      old,
      [0.2 + next() * 0.3, 0.09, 0.14 + next() * 0.14],
      [x, -0.052, back ? -1.16 - next() * 0.12 : 1.24 + next() * 0.1],
      {
        turned: [0, (next() - 0.5) * 0.5, (next() - 0.5) * 0.06],
        picture: 0.9,
      },
    );
  }
  return work.build();
}

/** A boulder with a word cut into it: stillness. */
function rock() {
  const group = new THREE.Group();
  const grey = stone(70, 9, 46, 3.4);
  const { next } = new Random(3);
  const boulder = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    const shape = new THREE.IcosahedronGeometry(1, 4);
    const { position, uv } = shape.attributes;
    const bump = [next() * 9, next() * 9, next() * 9];
    for (let i = 0; i < position.count; i++) {
      const p = [position.getX(i), position.getY(i), position.getZ(i)];
      const r =
        1 +
        0.11 * Math.sin(p[0] * 3.1 + bump[0]) * Math.sin(p[1] * 2.7 + bump[1]) +
        0.07 * Math.sin(p[2] * 6.3 + p[0] * 4 + bump[2]) +
        0.04 * Math.sin(p[1] * 11 + p[0] * 8);
      // it has a flat face towards us
      const front = Math.min(p[2] * r * d, d * 0.72);
      position.setXYZ(i, p[0] * r * w, p[1] * r * h, front);
      uv.setXY(i, p[0] * w, p[1] * h);
    }
    shape.computeVertexNormals();
    const mesh = new THREE.Mesh(shape, grey);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  boulder(2.45, 0.34, -2.75, 0.56, 0.74, 0.4);
  boulder(3.2, 0.06, -2.5, 0.42, 0.3, 0.34);
  boulder(1.86, -0.02, -2.45, 0.3, 0.2, 0.24);
  boulder(-3.5, 0.02, -2.6, 0.5, 0.32, 0.4);
  boulder(-2.95, -0.04, -2.35, 0.24, 0.16, 0.2);
  const word = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.62),
    matte("#fff", {
      map: paint(256, 256, (g) => {
        g.fillStyle = "#a3352a";
        g.font = lettering(220);
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText("靜", 128, 134);
        g.globalCompositeOperation = "destination-out";
        weather(g, 0.35, { cells: 16, octaves: 3, seed: 2, tile: 256 });
      }),
      transparent: true,
      depthWrite: false,
      roughness: 1,
    }),
  );
  word.position.set(2.45, 0.5, -2.75 + 0.4 * 0.72 + 0.022);
  group.add(word);
  return group;
}

/** The stems close by, which sway, and their leaves. */
class Grove {
  readonly group = new THREE.Group();
  private readonly stems: { mesh: THREE.Object3D; phase: number; lean: number }[] = [];

  constructor() {
    const { next } = new Random(19);
    const skin = matte("#fff", { map: stem(), roughness: 0.42 });
    const shape = new THREE.CylinderGeometry(0.86, 1, 1, 14, 1, true).translate(0, 0.5, 0);
    // rows of stems, denser and further away each time. The first ones leave the view on the middle open.
    const rows = [
      { z: -2.5, count: 13, open: 1.2 },
      { z: -3.4, count: 24, open: 0.5 },
      { z: -4.5, count: 34, open: 0 },
      { z: -5.9, count: 46, open: 0 },
      { z: -7.6, count: 58, open: 0 },
    ];
    const leaf = foliage();
    const leaves = matte("#fff", {
      map: leaf,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.8,
    });
    for (const [r, { z, count, open }] of rows.entries()) {
      const row = new THREE.Group();
      const spots: Spot[] = [];
      const sprays: Spot[] = [];
      const wide = 5.2 - z * 0.62;
      for (let i = 0; i < count; i++) {
        let x = lerp(-wide, wide, (i + next()) / count);
        if (Math.abs(x) < open) x += Math.sign(x || 1) * open;
        const deep = z + (next() - 0.5) * 0.8;
        const thick = 0.026 + next() * 0.022;
        const high = 6 + next() * 1.5;
        const tilt = (next() - 0.5) * 0.1;
        const light = 26 + next() * 22;
        spots.push({
          at: [x, -0.05, deep],
          size: [thick, high, thick],
          turned: [(next() - 0.5) * 0.06, next() * 7, tilt],
          tint: `hsl(${66 + next() * 34} ${20 + next() * 18}% ${light + 24}%)`,
        });
        const tufts = r < 2 ? 5 : 3;
        for (let k = 0; k < tufts; k++) {
          const y = 1.25 + next() * 2.6;
          const side = next() < 0.5 ? -1 : 1;
          sprays.push({
            at: [x - tilt * y + side * 0.28, y, deep + (next() - 0.5) * 0.3],
            size: [side * (0.62 + next() * 0.4), 0.5 + next() * 0.3, 1],
            turned: [(next() - 0.5) * 0.5, (next() - 0.5) * 1.1, (next() - 0.5) * 0.4],
            tint: `hsl(${72 + next() * 30} 30% ${46 + next() * 30}%)`,
          });
        }
      }
      row.add(repeat(shape, skin, spots), repeat(new THREE.PlaneGeometry(1, 1), leaves, sprays));
      this.group.add(row);
      this.stems.push({ mesh: row, phase: r * 1.3, lean: 0.006 + 0.002 * r });
    }
    // low shoots along the edge of the clearing
    const shoots: Spot[] = [];
    for (let i = 0; i < 60; i++) {
      const x = lerp(-5.4, 5.4, next());
      shoots.push({
        at: [x, 0.12 + next() * 0.14, -1.9 - next() * 1.6],
        size: [0.5 + next() * 0.4, 0.42 + next() * 0.3, 1],
        turned: [(next() - 0.5) * 0.4, (next() - 0.5) * 1.6, PI * (0.4 + next() * 0.24)],
        tint: `hsl(${72 + next() * 28} 26% ${34 + next() * 26}%)`,
      });
    }
    this.group.add(repeat(new THREE.PlaneGeometry(1, 1), leaves, shoots));
  }

  move(clock: number, wind: number) {
    for (const { mesh, phase, lean } of this.stems) {
      mesh.rotation.z = (lean + 0.012 * wind) * Math.sin(clock * (0.7 + wind) + phase);
    }
  }
}

/** Green skin with a pale ring under every joint. */
const stem = () =>
  paint(
    64,
    1024,
    (g, w, h) => {
      const joints = 17;
      for (let i = 0; i < joints; i++) {
        const y = (i * h) / joints;
        const part = h / joints;
        const skin = g.createLinearGradient(0, y, 0, y + part);
        skin.addColorStop(0, "#e6e9cc");
        skin.addColorStop(0.07, "#b7c284");
        skin.addColorStop(0.5, "#a0ae6c");
        skin.addColorStop(1, "#869658");
        g.fillStyle = skin;
        g.fillRect(0, y, w, part);
        g.fillStyle = "#4c5a28";
        g.fillRect(0, y - 2, w, 5);
        g.fillStyle = "#d9e0ae";
        g.fillRect(0, y + 3, w, 4);
      }
      weather(g, 0.2, { cells: 4, octaves: 5, seed: 33, tile: 256 });
    },
    [1, 1],
  );

/** A spray of long narrow leaves on a thin twig. */
const foliage = () =>
  paint(256, 256, (g) => {
    const { next } = new Random(29);
    g.strokeStyle = "#6e7f3a";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, 90);
    g.quadraticCurveTo(110, 70, 236, 120);
    g.stroke();
    for (let i = 0; i < 46; i++) {
      const t = 0.12 + next() * 0.86;
      const x = lerp(0, 236, t);
      const y = 90 - 40 * t * (1 - t) * 2 + 30 * t;
      const length = 52 + next() * 60;
      const angle = 0.5 + (next() - 0.35) * 1.9;
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.fillStyle = `hsl(${74 + next() * 24} ${34 + next() * 14}% ${32 + next() * 26}%)`;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(length * 0.3, -7, length, 0);
      g.quadraticCurveTo(length * 0.3, 7, 0, 0);
      g.fill();
      g.restore();
    }
  });

/** Beams of sun between the stems. */
class Shafts {
  readonly group = new THREE.Group();
  private readonly beams: THREE.MeshBasicMaterial[] = [];

  constructor() {
    const map = paint(128, 256, (g, w, h) => {
      const down = g.createLinearGradient(0, 0, 0, h);
      down.addColorStop(0, "rgba(255,250,205,.9)");
      down.addColorStop(0.7, "rgba(255,248,200,.35)");
      down.addColorStop(1, "rgba(255,248,200,0)");
      g.fillStyle = down;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "destination-in";
      const across = g.createLinearGradient(0, 0, w, 0);
      across.addColorStop(0, "rgba(0,0,0,0)");
      across.addColorStop(0.3, "rgba(0,0,0,.8)");
      across.addColorStop(0.5, "rgba(0,0,0,.45)");
      across.addColorStop(0.72, "rgba(0,0,0,1)");
      across.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = across;
      g.fillRect(0, 0, w, h);
    });
    const spots = [
      [-3.2, -3.1, 1],
      [-1.3, -4.2, 1.5],
      [0.8, -3.6, 0.8],
      [2.7, -5, 1.7],
      [4.6, -4.4, 1.1],
    ];
    for (const [x, z, wide] of spots) {
      const material = new THREE.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        side: THREE.DoubleSide,
      });
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(wide, 6.4), material);
      beam.position.set(x, 2.5, z);
      beam.rotation.z = -0.42;
      this.group.add(beam);
      this.beams.push(material);
    }
  }

  move(clock: number) {
    this.beams.forEach((beam, i) => {
      beam.opacity = 0.17 + 0.07 * Math.sin(clock * 0.35 + i * 2.3);
    });
  }
}

/** The shade of the leaves on the ground. */
class Dapples {
  readonly mesh: THREE.Mesh;
  private readonly picture = paint(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = "rgb(22 34 12/.62)";
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "destination-out";
      const { next } = new Random(51);
      for (let i = 0; i < 120; i++) {
        const x = next() * w;
        const y = next() * h;
        const r = 8 + next() * 46;
        // spots at the edge go on at the other side
        for (const dx of [0, x > w / 2 ? -w : w]) {
          for (const dy of [0, y > h / 2 ? -h : h]) {
            const spot = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
            spot.addColorStop(0, "rgba(0,0,0,.9)");
            spot.addColorStop(0.55, "rgba(0,0,0,.6)");
            spot.addColorStop(1, "rgba(0,0,0,0)");
            g.fillStyle = spot;
            g.beginPath();
            g.arc(x + dx, y + dy, r, 0, 7);
            g.fill();
          }
        }
      }
    },
    [5, 3.4],
  );

  constructor() {
    const material = new THREE.MeshBasicMaterial({
      map: this.picture,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(12, 7.6), material);
    this.mesh.rotation.x = -PI / 2;
    this.mesh.position.set(0, 0.001, -1.6);
  }

  move(clock: number, wind: number) {
    const far = 0.012 + 0.03 * wind;
    this.picture.offset.set(far * Math.sin(clock * 0.9), far * Math.cos(clock * 0.7));
  }
}

/** Stems behind stems, until there is only light. */
const depths = () =>
  paint(2048, 1024, (g, w, h) => {
    const light = g.createLinearGradient(0, 0, 0, h);
    light.addColorStop(0, "#9fb27c");
    light.addColorStop(0.45, "#dfe5c6");
    light.addColorStop(0.8, "#c9d2ae");
    light.addColorStop(1, "#98a274");
    g.fillStyle = light;
    g.fillRect(0, 0, w, h);
    const glow = g.createRadialGradient(w * 0.4, h * 0.42, 20, w * 0.4, h * 0.42, 620);
    glow.addColorStop(0, "rgba(255,255,232,.95)");
    glow.addColorStop(1, "rgba(255,255,232,0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    const { next } = new Random(8);
    for (let layer = 0; layer < 4; layer++) {
      const count = 74 - layer * 12;
      for (let i = 0; i < count; i++) {
        const x = next() * w;
        const wide = 5 + layer * 5 + next() * 7;
        const tone = 74 - layer * 11 + next() * 6;
        g.strokeStyle = `hsl(${76 + next() * 18} ${16 + layer * 4}% ${tone - 6}%/${0.5 + layer * 0.12})`;
        g.lineWidth = wide;
        const lean = (next() - 0.5) * 90;
        g.beginPath();
        g.moveTo(x, h);
        g.lineTo(x + lean, 0);
        g.stroke();
      }
      const mist = g.createLinearGradient(0, h * 0.55, 0, h);
      mist.addColorStop(0, "rgba(226,236,196,0)");
      mist.addColorStop(1, "rgba(226,236,196,.6)");
      g.fillStyle = mist;
      g.fillRect(0, 0, w, h);
    }
  });
