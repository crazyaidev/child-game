import * as THREE from "three";
import { FIGHTERS, MASTER_IDS } from "../../data/fighters";
import { lerp, PI, smoothstep } from "../../math";
import { Random } from "../../sim/random";
import { Banners, Falling, Mist, petalPicture, Smoke } from "../air";
import { lettering } from "../lettering";
import { Masonry } from "../masonry";
import { matte, paint } from "../parts";
import { horizon, type Place } from "../place";
import {
  lacquer,
  lattice,
  paintedBeam,
  planks,
  relief,
  roofTiles,
  slabs,
  stone,
  weather,
} from "../surfaces";
import { pine } from "../trees";

/** The courtyard lies this far below the top of the platform. */
const COURT = -0.36;
/** The middle of the hall, and the line of its columns. */
const HALL = { x: 2.7, z: -6.1, wide: 8.4, floor: 0.16 };

/** The courtyard of a temple in the mountains, early in the morning, with a stone platform for contests. */
export function buildTemple(): Place {
  const group = new THREE.Group();
  group.add(
    platform(),
    courtyard(),
    hall(),
    burner(),
    pine({ at: [-4.6, COURT, -4.7], high: 3.1, lean: 0.34, seed: 3 }),
  );
  group.add(pine({ at: [7.6, COURT, -4.4], high: 2.6, lean: -0.3, seed: 8 }));
  group.add(horizon(mountains(), 26, 13.5, -3.5));

  const banners = new Banners(
    MASTER_IDS.map((id, i) => {
      const side = i < 4 ? -1 : 1;
      const place = i < 4 ? 3 - i : i - 4;
      return {
        x: side * (2.45 + place * 0.72),
        y: 1.62 - place * 0.02,
        z: -2.55 - place * 0.12,
        width: 0.34,
        height: 1.42,
        turned: side * -0.12,
        dye: FIGHTERS[id].dye,
        text: FIGHTERS[id].chinese,
      };
    }),
  );
  const mist = new Mist("#f3f3ec", [
    { at: [-7, 0.4, -9], size: [13, 2.2], thick: 0.75 },
    { at: [5, 0.2, -9.6], size: [12, 1.8], thick: 0.5 },
    { at: [-9, 2.6, -17], size: [18, 4], thick: 0.7 },
    { at: [-3, -0.1, -7], size: [9, 1.1], thick: 0.4 },
    { at: [9, 3.6, -16], size: [16, 4.6], thick: 0.55 },
  ]);
  const smoke = new Smoke([-1.72, 0.42, -3.1], 1.7);
  const petals = new Falling(
    46,
    petalPicture(),
    ["#f0c8c6", "#f7e4e0", "#e7a9ab"],
    { wide: 8.5, high: 2.7, near: 1.1, far: -3.4 },
    0.036,
  );
  group.add(banners.group, mist.group, smoke.group, petals.mesh);

  return {
    group,
    says: "The courtyard of a temple in the mountains",
    dust: "#e8e4da",
    light: {
      sky: "#dfe5e3",
      haze: "#dde1da",
      hazeFrom: 1.4,
      hazeTo: 17,
      sun: { colour: "#ffe6c4", strength: 3.2, from: [-3.1, 4.3, 3.1] },
      fill: { colour: "#d8e6f4", strength: 0.9, from: [2.8, 1.2, 2.6] },
      rim: { colour: "#fff1da", strength: 2.1, from: [1.1, 3.6, -2.3] },
      around: { above: "#cfdce6", level: "#f1eee6", below: "#a39c8c", strength: 0.85 },
      exposure: 1,
    },
    move(clock, wind, seconds) {
      banners.move(clock, wind);
      mist.move(clock);
      smoke.move(clock, wind);
      petals.move(clock, wind, seconds);
    },
  };
}

/** The platform for contests: old slabs, with the eight trigrams set into the middle. */
function platform() {
  const work = new Masonry();
  const paving = slabs({ rows: 4, columns: 5, hue: 44, saturation: 7, light: 63, varies: 5 });
  const edge = stone(42, 8, 56);
  work.box(paving, [6.9, 0.2, 2.5], [0, -0.1, 0.1], { picture: 2.6 });
  // the rim stands a little higher than the slabs, but not where they fight
  work.box(edge, [7.1, 0.24, 0.16], [0, -0.108, -1.22], { picture: 1.4 });
  work.box(edge, [7.1, 0.24, 0.16], [0, -0.108, 1.42], { picture: 1.4 });
  for (const side of [-1, 1])
    work.box(edge, [0.16, 0.24, 2.6], [side * 3.5, -0.108, 0.1], { picture: 1.4 });
  work.box(edge, [6.8, 0.2, 2.4], [0, -0.28, 0.1], { picture: 1.4 });
  const front = carvedClouds();
  for (let i = -3; i <= 3; i++) {
    work.add(new THREE.PlaneGeometry(0.9, 0.17), front, { at: [i * 0.97, -0.115, 1.5015] });
  }
  const built = work.build();

  const inlay = new THREE.Mesh(
    new THREE.CircleGeometry(1.02, 72),
    matte("#fff", { map: trigrams(), transparent: true, roughness: 0.82, depthWrite: false }),
  );
  inlay.rotation.x = -PI / 2;
  inlay.position.set(0, 0.0012, 0.1);
  inlay.receiveShadow = true;
  built.add(inlay);
  return built;
}

/** Clouds cut into the stone, one panel after the other. */
const carvedClouds = () => {
  const draw = (
    g: CanvasRenderingContext2D,
    w: number,
    h: number,
    line: string,
    ground: string,
  ) => {
    g.fillStyle = ground;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = line;
    g.lineWidth = 7;
    g.strokeRect(8, 8, w - 16, h - 16);
    for (let i = 0; i < 5; i++) {
      const x = 56 + i * 100;
      const up = i % 2 ? -1 : 1;
      g.beginPath();
      g.arc(x, h / 2, 26, 0.4, 5.6);
      g.stroke();
      g.beginPath();
      g.arc(x, h / 2, 12, 0.4, 5);
      g.stroke();
      g.beginPath();
      g.moveTo(x + 24, h / 2 + 10 * up);
      g.quadraticCurveTo(x + 52, h / 2 + 34 * up, x + 78, h / 2 - 6 * up);
      g.stroke();
    }
  };
  return relief(
    512,
    96,
    (g, w, h) => {
      draw(g, w, h, "#8d8778", "#a39d8d");
      weather(g, 0.25, { cells: 6, octaves: 5, seed: 6 });
    },
    (g, w, h) => draw(g, w, h, "#fff", "#555"),
    { bumpScale: 6 },
  );
};

/** Heaven, lake, fire, thunder, earth, mountain, water, wind: 1 is a whole line, 0 a broken one, from the inside out. */
const TRIGRAMS = [
  [1, 1, 1],
  [1, 1, 0],
  [1, 0, 1],
  [1, 0, 0],
  [0, 0, 0],
  [0, 0, 1],
  [0, 1, 0],
  [0, 1, 1],
];

const trigrams = () =>
  paint(1024, 1024, (g) => {
    const dark = "rgb(58 62 62/.78)";
    const pale = "rgb(222 216 200/.8)";
    g.translate(512, 512);
    g.fillStyle = "rgb(150 146 134/.55)";
    g.beginPath();
    g.arc(0, 0, 506, 0, 7);
    g.fill();
    g.lineWidth = 12;
    g.strokeStyle = dark;
    for (const r of [498, 470, 226, 206]) {
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.stroke();
    }
    TRIGRAMS.forEach((lines, i) => {
      g.save();
      // heaven is at the far side, earth across from it
      g.rotate((i < 4 ? -i : 8 - i) * (PI / 4));
      g.fillStyle = dark;
      lines.forEach((whole, line) => {
        const y = -282 - line * 58;
        const half = 78 + line * 16;
        if (whole) g.fillRect(-half, y, half * 2, 34);
        else {
          g.fillRect(-half, y, half - 14, 34);
          g.fillRect(14, y, half - 14, 34);
        }
      });
      g.restore();
    });
    // the two halves of everything
    g.fillStyle = pale;
    g.beginPath();
    g.arc(0, 0, 190, 0, 7);
    g.fill();
    g.fillStyle = dark;
    g.beginPath();
    g.arc(0, 0, 190, -PI / 2, PI / 2);
    g.arc(0, 95, 95, PI / 2, -PI / 2, true);
    g.arc(0, -95, 95, PI / 2, -PI / 2);
    g.fill();
    for (const [y, colour] of [
      [-95, pale],
      [95, dark],
    ] as const) {
      g.fillStyle = colour;
      g.beginPath();
      g.arc(0, y, 27, 0, 7);
      g.fill();
    }
    g.globalCompositeOperation = "source-atop";
    g.setTransform(1, 0, 0, 1, 0, 0);
    weather(g, 0.4, { cells: 7, octaves: 5, seed: 17 });
  });

/** Flagstones, a railing along the drop on the left, and two stone lanterns. */
function courtyard() {
  const work = new Masonry();
  const paving = slabs({ rows: 6, columns: 7, hue: 40, saturation: 6, light: 55, varies: 6 });
  const pale = stone(46, 8, 74, 1.4);
  work.box(paving, [30, 0.2, 13], [0, COURT - 0.1, -1.2], { picture: 4.4 });

  // the railing
  const from = -9.4;
  const to = -1.7;
  const z = -5.6;
  const posts = 9;
  for (let i = 0; i <= posts; i++) {
    const x = lerp(from, to, i / posts);
    work.box(pale, [0.1, 0.56, 0.1], [x, COURT + 0.28, z]);
    work.add(new THREE.SphereGeometry(0.062, 10, 8), pale, {
      at: [x, COURT + 0.62, z],
      picture: 1,
    });
    work.add(new THREE.CylinderGeometry(0.03, 0.05, 0.05, 8), pale, { at: [x, COURT + 0.57, z] });
    if (i === posts) continue;
    const middle = x + (to - from) / posts / 2;
    const wide = (to - from) / posts - 0.1;
    work.box(pale, [wide, 0.05, 0.06], [middle, COURT + 0.47, z]);
    work.box(pale, [wide, 0.22, 0.05], [middle, COURT + 0.17, z]);
    for (const side of [-1, 0, 1]) {
      work.box(pale, [0.05, 0.16, 0.05], [middle + side * wide * 0.32, COURT + 0.37, z]);
    }
  }
  for (const x of [HALL.x - 1.75, HALL.x + 1.75]) lantern(work, pale, x, -4.1);

  // rods for the banners
  const pole = lacquer("#3a2a20");
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = side * (2.45 + i * 0.72);
      const back = -2.6 - i * 0.12;
      work.add(new THREE.CylinderGeometry(0.018, 0.022, 2.12, 8), pole, {
        at: [x - side * 0.2, COURT + 1.06, back],
      });
      work.add(new THREE.CylinderGeometry(0.01, 0.01, 0.46, 6), pole, {
        at: [x - side * 0.03, 1.64 - i * 0.02, back + 0.02],
        turned: [0, 0, PI / 2],
      });
      work.box(pale, [0.2, 0.12, 0.2], [x - side * 0.2, COURT + 0.06, back]);
    }
  }
  return work.build();
}

function lantern(work: Masonry, material: THREE.Material, x: number, z: number) {
  const y = COURT;
  work.box(material, [0.34, 0.08, 0.34], [x, y + 0.04, z]);
  work.add(new THREE.CylinderGeometry(0.055, 0.075, 0.42, 8), material, {
    at: [x, y + 0.29, z],
    picture: 1,
  });
  work.add(new THREE.CylinderGeometry(0.17, 0.09, 0.07, 8), material, {
    at: [x, y + 0.53, z],
    picture: 1,
  });
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    work.box(material, [0.035, 0.16, 0.035], [x + dx * 0.085, y + 0.64, z + dz * 0.085]);
  }
  work.add(new THREE.ConeGeometry(0.25, 0.15, 8, 1), material, {
    at: [x, y + 0.79, z],
    picture: 1,
  });
  work.add(new THREE.SphereGeometry(0.04, 8, 6), material, { at: [x, y + 0.89, z], picture: 1 });
}

/** The hall of the temple, on a terrace of its own, with stairs. */
function hall() {
  const { x, z, wide, floor } = HALL;
  const work = new Masonry();
  const pale = stone(46, 8, 72, 1.4);
  const red = lacquer("#74332a", 0.5);
  const beam = paintedBeam();
  const tiles = roofTiles(196, 12, 34);
  const dark = lacquer("#2a1c16", 0.6);
  const door = lattice("#6a3a31", "#2b211d");
  const brackets = matte("#2f6b62", { roughness: 0.8 });
  const gold = matte("#c8973a", { roughness: 0.42, metalness: 0.6 });

  // the terrace and its stairs
  work.box(pale, [wide + 1.4, floor - COURT, 3.4], [x, (floor + COURT) / 2, z - 0.95], {
    picture: 1.6,
  });
  work.box(pale, [wide + 1.5, 0.05, 3.5], [x, floor - 0.02, z - 0.95], { picture: 1.6 });
  const steps = 5;
  for (let i = 0; i < steps; i++) {
    const top = lerp(floor, COURT, (i + 1) / (steps + 1));
    work.box(pale, [2.5, top - COURT, 0.19], [x, (top + COURT) / 2, z + 0.84 + i * 0.19], {
      picture: 1.2,
    });
  }
  for (const side of [-1, 1]) {
    work.box(pale, [0.14, 0.2, 1.1], [x + side * 1.33, COURT + 0.28, z + 1.16], {
      turned: [0.42, 0, 0],
      picture: 1.2,
    });
  }

  // columns, doors and beams
  const columns = 6;
  const front = z + 0.45;
  const back = z - 0.62;
  for (let i = 0; i < columns; i++) {
    const at = x + lerp(-wide / 2 + 0.35, wide / 2 - 0.35, i / (columns - 1));
    work.add(new THREE.CylinderGeometry(0.095, 0.1, 1.92, 18), red, {
      at: [at, floor + 0.96, front],
    });
    work.add(new THREE.CylinderGeometry(0.13, 0.16, 0.1, 18), pale, {
      at: [at, floor + 0.05, front],
      picture: 1,
    });
    if (i === columns - 1) continue;
    const pitch = (wide - 0.7) / (columns - 1);
    const middle = at + pitch / 2;
    for (let leaf = 0; leaf < 4; leaf++) {
      const w = (pitch - 0.1) / 4;
      work.add(new THREE.PlaneGeometry(w - 0.012, 1.6), door, {
        at: [middle + (leaf - 1.5) * w, floor + 0.82, back + 0.01],
      });
    }
  }
  work.box(dark, [wide - 0.3, 1.95, 0.05], [x, floor + 0.96, back - 0.04]);
  work.box(beam, [wide - 0.3, 0.2, 0.1], [x, floor + 1.78, front], { picture: 1.62 });
  work.box(beam, [wide - 0.1, 0.12, 0.2], [x, floor + 1.95, front], { picture: 1.2 });
  work.box(beam, [wide - 0.3, 0.2, 0.06], [x, floor + 1.74, back + 0.03], { picture: 1.62 });

  // brackets carry the eaves
  const count = 21;
  for (let i = 0; i < count; i++) {
    const at = x + lerp(-wide / 2 + 0.2, wide / 2 - 0.2, i / (count - 1));
    work.box(brackets, [0.07, 0.07, 0.34], [at, floor + 2.05, front + 0.06]);
    work.box(brackets, [0.24, 0.05, 0.08], [at, floor + 2.11, front + 0.14]);
    work.box(brackets, [0.06, 0.06, 0.52], [at, floor + 2.16, front + 0.12]);
    work.box(gold, [0.04, 0.04, 0.012], [at, floor + 2.16, front + 0.385]);
  }

  const built = work.build();
  // the eaves keep the sun off the doors
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(wide - 0.4, 1.9),
    new THREE.MeshBasicMaterial({ map: shadeOfTheEaves(), transparent: true, depthWrite: false }),
  );
  shade.position.set(x, floor + 0.96, back + 0.06);
  built.add(shade);
  const roof = new THREE.Mesh(roofShape(wide + 1.5, 3.6, wide - 1.6, 1.46), tiles);
  roof.position.set(x, floor + 2.22, z - 0.95);
  built.add(roof);
  const eaves = new THREE.Mesh(roofShape(wide + 1.44, 3.54, wide - 1.6, 1.3), planksUnder());
  eaves.position.set(x, floor + 2.18, z - 0.95);
  built.add(eaves);

  // the ridge, with a fish tail at both ends
  const ridge = new Masonry();
  const cap = matte("#46575c", { roughness: 0.7 });
  ridge.box(cap, [wide - 1.5, 0.2, 0.14], [x, floor + 3.74, z - 0.95]);
  for (const side of [-1, 1]) {
    ridge.add(new THREE.TorusGeometry(0.17, 0.06, 8, 14, PI * 0.9), cap, {
      at: [x + side * (wide / 2 - 0.84), floor + 3.86, z - 0.95],
      turned: [0, side < 0 ? PI : 0, 0.5],
    });
  }
  built.add(ridge.build());

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.5, 0.06),
    matte("#fff", { map: nameBoard(), roughness: 0.5 }),
  );
  board.position.set(x, floor + 1.92, front + 0.3);
  board.rotation.x = 0.16;
  built.add(board);
  return built;
}

const shadeOfTheEaves = () =>
  paint(8, 128, (g) => {
    const shade = g.createLinearGradient(0, 0, 0, 128);
    shade.addColorStop(0, "rgb(18 16 20/.82)");
    shade.addColorStop(0.5, "rgb(18 16 20/.5)");
    shade.addColorStop(1, "rgb(18 16 20/.22)");
    g.fillStyle = shade;
    g.fillRect(0, 0, 8, 128);
  });

const planksUnder = () => planks(6, 14, 38, 20, { side: THREE.DoubleSide, roughness: 0.9 });

/** A roof with four slopes that grow steeper towards the ridge. Its corners turn up. */
function roofShape(wide: number, deep: number, ridge: number, high: number) {
  const across = 64;
  const along = 24;
  const shape = new THREE.PlaneGeometry(1, 1, across, along);
  const { position, uv } = shape.attributes;
  const hip = (wide - ridge) / 2;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) * wide;
    const z = -position.getY(i) * deep;
    const fromFront = (deep / 2 - Math.abs(z)) / (deep / 2);
    const fromSide = (wide / 2 - Math.abs(x)) / hip;
    const up = Math.min(1, fromFront, fromSide);
    const corner =
      smoothstep(Math.abs(x) / (wide / 2), 0.62, 1) * smoothstep(Math.abs(z) / (deep / 2), 0.35, 1);
    position.setXYZ(i, x, high * (0.42 * up + 0.58 * up * up) + 0.34 * corner * corner, z);
    // the rows of tiles run down each slope
    if (fromFront <= fromSide) uv.setXY(i, x / 0.62, up * 3.2);
    else uv.setXY(i, z / 0.62, up * 3.2);
  }
  shape.computeVertexNormals();
  return shape;
}

const nameBoard = () =>
  paint(512, 220, (g, w, h) => {
    g.fillStyle = "#12233a";
    g.fillRect(0, 0, w, h);
    g.lineWidth = 22;
    g.strokeStyle = "#a9782a";
    g.strokeRect(11, 11, w - 22, h - 22);
    g.lineWidth = 4;
    g.strokeStyle = "#e4bb62";
    g.strokeRect(26, 26, w - 52, h - 52);
    g.fillStyle = "#e4bb62";
    g.font = lettering(136);
    g.textAlign = "center";
    g.textBaseline = "middle";
    // read from right to left, as it was then
    g.fillText("當武", w / 2, h / 2 + 4);
    weather(g, 0.12, { cells: 5, octaves: 4, seed: 4, tile: 512 });
  });

/** A bronze burner on three legs. */
function burner() {
  const work = new Masonry();
  const bronze = relief(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = "#5d5a42";
      g.fillRect(0, 0, w, h);
      weather(g, 0.45, { cells: 5, octaves: 5, seed: 23, tile: 256 });
    },
    (g, w, h) => {
      g.fillStyle = "#777";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#ddd";
      for (let i = 0; i < 8; i++) g.fillRect(i * 32 + 6, 96, 20, 52);
      weather(g, 0.3, { cells: 9, octaves: 4, seed: 24, tile: 256 });
    },
    { metalness: 0.7, roughness: 0.55 },
  );
  const pale = stone(46, 8, 70, 1.4);
  const [x, y, z] = [-1.72, COURT, -3.1];
  work.box(pale, [0.8, 0.14, 0.8], [x, y + 0.07, z]);
  const bowl = new THREE.LatheGeometry(
    [
      [0.02, 0],
      [0.19, 0.03],
      [0.27, 0.13],
      [0.28, 0.24],
      [0.25, 0.31],
      [0.29, 0.335],
      [0.29, 0.36],
      [0.23, 0.355],
      [0.2, 0.3],
    ].map(([r, h]) => new THREE.Vector2(r, h)),
    28,
  );
  work.add(bowl, bronze, { at: [x, y + 0.36, z] });
  for (let i = 0; i < 3; i++) {
    const angle = i * 2.094 + 0.5;
    work.add(new THREE.CylinderGeometry(0.05, 0.032, 0.27, 10), bronze, {
      at: [x + Math.cos(angle) * 0.17, y + 0.27, z + Math.sin(angle) * 0.17],
      turned: [Math.sin(angle) * 0.16, 0, -Math.cos(angle) * 0.16],
    });
  }
  for (const side of [-1, 1]) {
    work.add(new THREE.TorusGeometry(0.075, 0.02, 8, 16), bronze, {
      at: [x + side * 0.27, y + 0.76, z],
      size: [0.8, 1.2, 1],
    });
  }
  return work.build();
}

/** Peaks above the clouds, one range behind the other. The further away, the paler. */
const mountains = () =>
  paint(2048, 1024, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#a9bfcd");
    sky.addColorStop(0.42, "#d3dcdb");
    sky.addColorStop(0.66, "#f1ead9");
    sky.addColorStop(1, "#e4e4db");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const sun = g.createRadialGradient(w * 0.36, h * 0.5, 10, w * 0.36, h * 0.5, 460);
    sun.addColorStop(0, "rgba(255,244,214,.95)");
    sun.addColorStop(0.12, "rgba(255,238,204,.5)");
    sun.addColorStop(1, "rgba(255,236,204,0)");
    g.fillStyle = sun;
    g.fillRect(0, 0, w, h);

    const ranges = [
      { base: 0.72, high: 0.17, colour: [186, 200, 204], seed: 4, peaks: 13 },
      { base: 0.77, high: 0.27, colour: [156, 176, 181], seed: 9, peaks: 9 },
      { base: 0.83, high: 0.36, colour: [118, 142, 146], seed: 15, peaks: 7 },
      { base: 0.92, high: 0.3, colour: [82, 106, 106], seed: 22, peaks: 8 },
    ] as const;
    for (const { base, high, colour, seed, peaks } of ranges) {
      const { next } = new Random(seed);
      // steep pillars of rock with rounded tops
      const tops = Array.from({ length: peaks }, (_, i) => ({
        x: ((i + 0.2 + next() * 0.6) / peaks) * w,
        r: (w / peaks) * (0.32 + next() * 0.4),
        h: (0.45 + next() * 0.55) * high * h,
        sharp: 1.6 + next() * 2.2,
      }));
      const rough = Array.from({ length: 64 }, next);
      const noise = (x: number, scale: number) => {
        const at = (x / scale) % 64;
        const i = Math.floor(at);
        return lerp(rough[i], rough[(i + 1) % 64], at - i) - 0.5;
      };
      const ridge = (x: number) => {
        let up = 0;
        for (const top of tops) {
          const off = Math.abs(x - top.x) / top.r;
          if (off < 1.5) up = Math.max(up, top.h * Math.max(0, 1 - (off / 1.5) ** top.sharp));
        }
        return up + noise(x, 37) * 22 + noise(x, 11) * 12 + noise(x + 400, 4) * 5;
      };
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 3) g.lineTo(x, base * h - ridge(x));
      g.lineTo(w, h);
      g.closePath();
      const [r, gr, b] = colour;
      const fade = g.createLinearGradient(0, (base - high) * h, 0, base * h);
      fade.addColorStop(0, `rgb(${r} ${gr} ${b})`);
      fade.addColorStop(0.55, `rgb(${r + 14} ${gr + 14} ${b + 12}/.92)`);
      fade.addColorStop(1, "rgb(232 233 224/.25)");
      g.fillStyle = fade;
      g.fill();
      // strokes of a dry brush down the rock
      g.save();
      g.clip();
      for (let i = 0; i < 260; i++) {
        const x = next() * w;
        const top = base * h - ridge(x);
        const length = 20 + next() * 90;
        g.strokeStyle =
          next() < 0.6 ? `rgb(${r - 40} ${gr - 36} ${b - 34}/.16)` : "rgb(255 250 235/.13)";
        g.lineWidth = 2 + next() * 7;
        g.beginPath();
        g.moveTo(x, top + next() * 50);
        g.quadraticCurveTo(
          x + (next() - 0.5) * 30,
          top + length * 0.6,
          x + (next() - 0.5) * 60,
          top + length,
        );
        g.stroke();
      }
      g.restore();
      // and mist at its feet
      const mist = g.createLinearGradient(0, (base - 0.12) * h, 0, (base + 0.05) * h);
      mist.addColorStop(0, "rgba(238,238,230,0)");
      mist.addColorStop(1, "rgba(238,238,230,.85)");
      g.fillStyle = mist;
      g.fillRect(0, (base - 0.12) * h, w, h);
    }
  });
