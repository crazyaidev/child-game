import * as THREE from "three";
import { PI } from "../math";
import { lettering } from "./lettering";
import { ball, enamel, hoop, matte, MATERIAL, paint, put, roundedBox } from "./parts";

/** The playroom: floor, play mat, walls, window, shelf and bench. */
export function buildRoom() {
  const room = new THREE.Group();
  addFloor(room);
  addPlayMat(room);
  addWalls(room);
  addWindow(room);
  addBunting(room);
  addShelf(room);
  addAlphabetBlocks(room);
  addBench(room);
  return room;
}

function addFloor(room: THREE.Group) {
  const planks = paint(
    1024,
    1024,
    (g, w) => {
      for (let y = 0; y < 8; y++) {
        const off = (y % 2) * 230;
        for (let x = -1; x < 4; x++) {
          const l = 62 + (((x + 2) * 7 + y * 5) % 5) * 2.2;
          g.fillStyle = `hsl(33 58% ${l}%)`;
          g.fillRect(x * 400 + off, y * 128, 398, 126);
          g.strokeStyle = "rgb(140 84 34/.13)";
          g.lineWidth = 2;
          for (let k = 0; k < 6; k++) {
            g.beginPath();
            const yy = y * 128 + 14 + k * 19;
            g.moveTo(x * 400 + off, yy);
            g.bezierCurveTo(
              x * 400 + off + 120,
              yy + 7 * Math.sin(x + k),
              x * 400 + off + 260,
              yy - 7 * Math.cos(y + k),
              x * 400 + off + 398,
              yy,
            );
            g.stroke();
          }
        }
        g.fillStyle = "rgb(110 62 22/.45)";
        g.fillRect(0, y * 128 + 126, w, 2);
      }
    },
    [4, 6.4],
  );
  const floor = put(
    room,
    new THREE.PlaneGeometry(16, 22),
    matte("#d9c9b4", { map: planks, roughness: 0.55 }),
    [0, -0.05, 7.1],
    1,
    [-PI / 2, 0, 0],
  );
  floor.castShadow = false;
}

function addPlayMat(room: THREE.Group) {
  put(
    room,
    roundedBox(3.96, 0.05, 1.62, 0.024),
    matte("#ef9d38", { roughness: 0.8 }),
    [0, -0.0255, 0],
  );
  const picture = paint(2048, 824, (g, w, h) => {
    const n = 10;
    const m = 4;
    const s = w / n;
    const t = h / m;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < m; j++) {
        g.fillStyle = (i + j) % 2 ? "#ffe9c6" : "#8ecbf4";
        g.fillRect(i * s, j * t, s + 1, t + 1);
      }
    }
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < m; j++) {
        const c = (i + j) % 2 ? "#ffe9c6" : "#8ecbf4";
        g.fillStyle = c;
        if (i < n - 1) {
          g.beginPath();
          g.arc((i + 1) * s + 13, (j + 0.3) * t, 22, 0, 7);
          g.arc((i + 1) * s + 13, (j + 0.7) * t, 22, 0, 7);
          g.fill();
        }
        if (j < m - 1) {
          g.beginPath();
          g.arc((i + 0.3) * s, (j + 1) * t + 13, 22, 0, 7);
          g.arc((i + 0.7) * s, (j + 1) * t + 13, 22, 0, 7);
          g.fill();
        }
      }
    }
    g.lineWidth = 20;
    g.strokeStyle = "#ef9d38";
    g.beginPath();
    g.arc(w / 2, h / 2, 258, 0, 7);
    g.stroke();
    g.fillStyle = "rgb(255 244 223/.92)";
    g.beginPath();
    g.arc(w / 2, h / 2, 246, 0, 7);
    g.fill();
    g.save();
    g.translate(w / 2, h / 2 + 18);
    drawBear(g, 0, 0, 150);
    g.restore();
  });
  const mat = put(
    room,
    new THREE.PlaneGeometry(3.86, 1.52),
    matte("#e6dccb", { map: picture, roughness: 0.9 }),
    [0, 0.0006, 0],
    1,
    [-PI / 2, 0, 0],
  );
  mat.castShadow = false;
}

function drawBear(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const spot = (a: number, b: number, size: number, colour: string, tall = size) => {
    g.fillStyle = colour;
    g.beginPath();
    g.ellipse(x + a * r, y + b * r, size * r, tall * r, 0, 0, 7);
    g.fill();
  };
  for (const s of [-1, 1]) {
    spot(0.72 * s, -0.72, 0.36, "#b8742f");
    spot(0.72 * s, -0.72, 0.19, "#8a5222");
  }
  spot(0, 0, 1, "#cf8b41", 0.92);
  spot(0, 0.36, 0.44, "#fbeed8", 0.34);
  for (const s of [-1, 1]) spot(0.4 * s, -0.08, 0.1, "#22180f");
  spot(0, 0.2, 0.15, "#22180f", 0.1);
}

function addWalls(room: THREE.Group) {
  const wall = paint(2048, 1024, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h * 0.8);
    s.addColorStop(0, "#62b0ee");
    s.addColorStop(1, "#a5d8fb");
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    const cloud = (x: number, y: number, r: number) => {
      g.fillStyle = "rgb(255 255 255/.62)";
      for (const [a, b, q] of [
        [0, 0, 1],
        [-0.95, 0.22, 0.7],
        [0.95, 0.2, 0.76],
        [-0.4, -0.42, 0.72],
        [0.46, -0.36, 0.62],
      ]) {
        g.beginPath();
        g.arc(x + a * r, y + b * r, q * r, 0, 7);
        g.fill();
      }
    };
    cloud(240, 470, 58);
    cloud(840, 560, 44);
    cloud(1560, 430, 54);
    cloud(1880, 640, 42);
    cloud(1130, 640, 40);
    cloud(980, 380, 48);
    cloud(1240, 470, 38);
    g.fillStyle = "#fdf0d8";
    g.fillRect(0, h * 0.8, w, h * 0.2);
    g.fillStyle = "rgb(160 120 70/.20)";
    for (let x = 0; x < w; x += 64) g.fillRect(x, h * 0.815, 3, h);
    g.fillStyle = "#fffaf0";
    g.fillRect(0, h * 0.785, w, 18);
    g.fillRect(0, h * 0.955, w, 46);
    g.fillStyle = "rgb(120 80 40/.18)";
    g.fillRect(0, h * 0.785 + 18, w, 4);
    g.fillRect(0, h * 0.955 - 4, w, 4);
  });
  const back = put(
    room,
    new THREE.PlaneGeometry(9.6, 4.0),
    matte("#fff", { map: wall, roughness: 0.95 }),
    [0, 1.95, -2.15],
  );
  back.castShadow = false;
  const side = (x: number, turn: number) => {
    const m = put(
      room,
      new THREE.PlaneGeometry(7, 4.0),
      matte("#8fcbf5", { roughness: 0.95 }),
      [x, 1.95, 1.2],
      1,
      [0, turn, 0],
    );
    m.castShadow = false;
  };
  side(-4.7, PI / 2);
  side(4.7, -PI / 2);
}

function addWindow(room: THREE.Group) {
  const view = paint(512, 512, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, "#bfe6ff");
    s.addColorStop(1, "#fff6da");
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffe27a";
    g.beginPath();
    g.arc(370, 130, 52, 0, 7);
    g.fill();
    g.fillStyle = "#8fd06a";
    g.beginPath();
    g.ellipse(120, 540, 330, 190, 0, 0, 7);
    g.fill();
    g.fillStyle = "#74bd57";
    g.beginPath();
    g.ellipse(430, 560, 300, 170, 0, 0, 7);
    g.fill();
  });
  const frame = new THREE.Group();
  frame.position.set(-1.45, 1.46, -2.12);
  room.add(frame);
  put(
    frame,
    new THREE.PlaneGeometry(1.02, 0.98),
    new THREE.MeshBasicMaterial({ map: view }),
    [0, 0, 0],
  ).castShadow = false;
  for (const [w, h, x, y] of [
    [1.18, 0.08, 0, 0.52],
    [1.26, 0.1, 0, -0.53],
    [0.08, 1.1, -0.55, 0],
    [0.08, 1.1, 0.55, 0],
    [0.05, 1, 0, 0],
    [1.05, 0.05, 0, 0.02],
  ]) {
    put(frame, roundedBox(w, h, 0.07, 0.02), MATERIAL.cream, [x, y, 0.03]);
  }
}

function addBunting(room: THREE.Group) {
  const c = ["#f0a030", "#e4523f", "#fff1d8", "#2f56b8", "#35a08c"];
  const tri = new THREE.BufferGeometry();
  tri.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([-0.105, 0, 0, 0.105, 0, 0, 0, -0.22, 0], 3),
  );
  tri.computeVertexNormals();
  const yy = (x: number) => 2.62 - 0.3 * (1 - (((x + 3.6) % 2.4) / 1.2 - 1) ** 2);
  for (let i = 0; i < 30; i++) {
    const x = -3.5 + i * 0.24;
    const m = put(room, tri, matte(c[i % 5], { side: THREE.DoubleSide }), [x, yy(x), -2.02]);
    m.rotation.z = Math.atan2(yy(x + 0.05) - yy(x - 0.05), 0.1);
  }
}

function addShelf(room: THREE.Group) {
  const shelf = new THREE.Group();
  shelf.position.y = -0.3;
  room.add(shelf);

  put(shelf, roundedBox(1.25, 0.05, 0.26, 0.015), MATERIAL.wood, [1.62, 1.38, -2.0]);
  put(shelf, roundedBox(1.25, 0.05, 0.26, 0.015), MATERIAL.wood, [1.62, 1.86, -2.0]);
  for (const x of [1.02, 2.22]) {
    put(shelf, roundedBox(0.05, 0.62, 0.24, 0.015), MATERIAL.wood, [x, 1.62, -2.0]);
  }
  ["#e4523f", "#f0a030", "#ffe9c6", "#35a08c", "#2f56b8"].forEach((c, i) =>
    put(shelf, hoop(0.115 - 0.015 * i, 0.026), enamel(c), [1.28, 1.435 + 0.046 * i, -1.98], 1, [
      PI / 2,
      0,
      0,
    ]),
  );
  put(shelf, ball, enamel("#2f56b8"), [1.62, 1.505, -1.97], 0.1);
  put(shelf, hoop(0.1, 0.012), MATERIAL.cream, [1.62, 1.505, -1.97], 1, [0.5, 0.4, 0]);
  (
    [
      ["#e4523f", 0.2],
      ["#35a08c", 0.24],
      ["#f0a030", 0.18],
      ["#2f56b8", 0.22],
      ["#ffe9c6", 0.2],
    ] as const
  ).forEach(([c, h], i) =>
    put(shelf, roundedBox(0.045, h, 0.15, 0.008), matte(c), [
      1.86 + 0.052 * i,
      1.405 + h / 2,
      -1.99,
    ]),
  );
  put(
    shelf,
    new THREE.CylinderGeometry(0.12, 0.12, 0.13, 28),
    enamel("#e4523f"),
    [1.4, 1.95, -1.98],
  );
  put(
    shelf,
    new THREE.CylinderGeometry(0.124, 0.124, 0.025, 28),
    MATERIAL.cream,
    [1.4, 2.02, -1.98],
  );
  put(shelf, ball, enamel("#35a08c"), [1.75, 1.96, -1.98], [0.09, 0.08, 0.09]);
  put(shelf, ball, MATERIAL.honey, [1.75, 2.07, -1.97], 0.055);
  put(
    shelf,
    roundedBox(0.13, 0.13, 0.13, 0.02),
    enamel("#f0a030"),
    [2.03, 1.95, -1.98],
    1,
    [0, 0.5, 0],
  );
}

function addAlphabetBlocks(room: THREE.Group) {
  const letter = (t: string, c: string) =>
    paint(128, 128, (g) => {
      g.fillStyle = "#fff3dc";
      g.fillRect(0, 0, 128, 128);
      g.lineWidth = 12;
      g.strokeStyle = c;
      g.strokeRect(9, 9, 110, 110);
      g.fillStyle = c;
      g.font = lettering(600, 82);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(t, 64, 70);
    });
  (
    [
      ["B", "#e4523f", -2.42, 0.11, -0.95, 0.3],
      ["E", "#2f56b8", -2.17, 0.11, -1.12, -0.2],
      ["A", "#35a08c", -2.3, 0.33, -1.02, 0.1],
      ["R", "#f0a030", 2.36, 0.11, -1.0, -0.25],
      ["H", "#e4523f", 2.62, 0.11, -0.84, 0.35],
      ["I", "#2f56b8", 2.47, 0.33, -0.93, 0.05],
      ["!", "#35a08c", -2.62, 0.11, 0.62, 0.6],
    ] as const
  ).forEach(([t, c, x, y, z, r]) =>
    put(
      room,
      roundedBox(0.22, 0.22, 0.22, 0.022),
      matte("#fff", { map: letter(t, c), roughness: 0.6 }),
      [x, y - 0.05, z],
      1,
      [0, r, 0],
    ),
  );
}

function addBench(room: THREE.Group) {
  put(room, roundedBox(4.1, 0.05, 0.34, 0.02), MATERIAL.wood, [0, 0.235, -1.52]);
  for (const x of [-1.8, -0.6, 0.6, 1.8]) {
    put(room, roundedBox(0.07, 0.25, 0.28, 0.02), MATERIAL.wood, [x, 0.09, -1.52]);
  }
}
