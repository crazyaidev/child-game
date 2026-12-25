import * as THREE from "three";
import { lerp } from "../math";
import { Random } from "../sim/random";
import { matte, paint, type Draw } from "./parts";

/* What the places are made of. Every surface is painted here when a place is built, so there are no pictures to load. */

/** Grey clouds that repeat without a seam, from 0 to 1. */
function cloudy(size: number, cells: number, octaves: number, seed: number) {
  const values = new Float32Array(size * size);
  const { next } = new Random(seed);
  let strength = 0.5;
  let sum = 0;
  for (let octave = 0; octave < octaves; octave++, strength *= 0.55) {
    const n = cells << octave;
    const grid = Float32Array.from({ length: n * n }, next);
    sum += strength;
    for (let y = 0, i = 0; y < size; y++) {
      const gy = (y / size) * n;
      const y0 = Math.floor(gy);
      const ty = gy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const above = (y0 % n) * n;
      const below = ((y0 + 1) % n) * n;
      for (let x = 0; x < size; x++, i++) {
        const gx = (x / size) * n;
        const x0 = Math.floor(gx);
        const tx = gx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const a = x0 % n;
        const b = (x0 + 1) % n;
        const top = grid[above + a] + (grid[above + b] - grid[above + a]) * sx;
        const bottom = grid[below + a] + (grid[below + b] - grid[below + a]) * sx;
        values[i] += (top + (bottom - top) * sy) * strength;
      }
    }
  }
  for (let i = 0; i < values.length; i++) values[i] /= sum;
  return values;
}

/** A see-through film of grain. `dark` and `light` are how much it takes away and adds. */
function film(size: number, cells: number, octaves: number, seed: number, dark = 1, light = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  const image = g.createImageData(size, size);
  cloudy(size, cells, octaves, seed).forEach((value, i) => {
    const off = (value - 0.5) * 2;
    const shade = off < 0 ? 0 : 255;
    image.data.set([shade, shade, shade, Math.abs(off) * 255 * (off < 0 ? dark : light)], i * 4);
  });
  g.putImageData(image, 0, 0);
  return canvas;
}

const films = new Map<string, HTMLCanvasElement>();
/** Lays grain over what is painted so far. */
export function weather(
  g: CanvasRenderingContext2D,
  strength: number,
  { cells = 4, octaves = 5, seed = 1, tile = 512 } = {},
) {
  const key = [cells, octaves, seed].join();
  let grain = films.get(key);
  if (!grain) films.set(key, (grain = film(256, cells, octaves, seed)));
  g.save();
  g.globalAlpha = strength;
  const { width, height } = g.canvas;
  for (let y = 0; y < height; y += tile) {
    for (let x = 0; x < width; x += tile) g.drawImage(grain, x, y, tile, tile);
  }
  g.restore();
}
/** The grain is only needed while places are built. */
export const forgetGrain = () => films.clear();

/** Paints the colour, and with the same strokes how high everything stands. */
export function relief(
  width: number,
  height: number,
  colour: Draw,
  heights: Draw,
  options: THREE.MeshStandardMaterialParameters = {},
) {
  const map = paint(width, height, colour, [1, 1]);
  const bumpMap = paint(width, height, heights, [1, 1]);
  bumpMap.colorSpace = THREE.NoColorSpace;
  return matte("#fff", { map, bumpMap, bumpScale: 2, roughness: 0.9, ...options });
}

const shade = (lightness: number, hue: number, saturation: number) =>
  `hsl(${hue} ${saturation}% ${lightness}%)`;

interface Slabs {
  rows: number;
  columns: number;
  hue: number;
  saturation: number;
  light: number;
  /** How much one stone differs from the next. */
  varies?: number;
  joint?: string;
  size?: number;
}

/** Stone slabs, every second row moved by half a slab. */
export function slabs({
  rows,
  columns,
  hue,
  saturation,
  light,
  varies = 7,
  joint = "rgb(40 42 40/.75)",
  size = 1024,
}: Slabs) {
  const each = (
    g: CanvasRenderingContext2D,
    draw: (x: number, y: number, w: number, h: number, luck: number) => void,
  ) => {
    const { next } = new Random(rows * 31 + columns);
    const w = size / columns;
    const h = size / rows;
    for (let row = 0; row < rows; row++) {
      const shift = row % 2 ? w / 2 : 0;
      for (let column = 0; column < columns; column++) {
        const luck = next();
        const x = column * w + shift;
        draw(x, row * h, w, h, luck);
        // whatever sticks out on the right comes in again on the left
        if (x + w > size) draw(x - size, row * h, w, h, luck);
      }
    }
  };
  return relief(
    size,
    size,
    (g) => {
      each(g, (x, y, w, h, luck) => {
        g.fillStyle = shade(light + (luck - 0.5) * 2 * varies, hue + luck * 8, saturation);
        g.fillRect(x, y, w + 1, h + 1);
      });
      weather(g, 0.2, { cells: 5, octaves: 6 });
      weather(g, 0.12, { cells: 24, octaves: 3, seed: 5 });
      each(g, (x, y, w, h) => {
        g.strokeStyle = joint;
        g.lineWidth = 4;
        g.strokeRect(x, y, w, h);
        g.strokeStyle = "rgb(255 255 250/.16)";
        g.lineWidth = 2;
        g.strokeRect(x + 4, y + 4, w - 8, h - 8);
      });
    },
    (g) => {
      each(g, (x, y, w, h, luck) => {
        const grey = Math.round(176 + luck * 44);
        g.fillStyle = `rgb(${grey} ${grey} ${grey})`;
        g.fillRect(x, y, w + 1, h + 1);
      });
      weather(g, 0.4, { cells: 12, octaves: 5, seed: 3 });
      each(g, (x, y, w, h) => {
        g.strokeStyle = "#111";
        g.lineWidth = 6;
        g.strokeRect(x, y, w, h);
      });
    },
  );
}

/** Rough stone in one piece. */
export const stone = (hue: number, saturation: number, light: number, bump = 2.4) =>
  relief(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = shade(light, hue, saturation);
      g.fillRect(0, 0, w, h);
      weather(g, 0.24, { cells: 4, octaves: 6, seed: 8 });
      weather(g, 0.14, { cells: 30, octaves: 3, seed: 5 });
    },
    (g, w, h) => {
      g.fillStyle = "#888";
      g.fillRect(0, 0, w, h);
      weather(g, 0.7, { cells: 14, octaves: 5, seed: 9 });
    },
    { bumpScale: bump },
  );

/** Planks side by side, with the grain along them. */
export function planks(
  count: number,
  hue: number,
  saturation: number,
  light: number,
  options: THREE.MeshStandardMaterialParameters = {},
) {
  const size = 1024;
  const each = (draw: (y: number, h: number, luck: number, i: number) => void) => {
    const { next } = new Random(count * 7);
    for (let i = 0; i < count; i++) draw((i * size) / count, size / count, next(), i);
  };
  return relief(
    size,
    size,
    (g) => {
      each((y, h, luck, i) => {
        g.fillStyle = shade(light + (luck - 0.5) * 9, hue + (luck - 0.5) * 8, saturation);
        g.fillRect(0, y, size, h + 1);
        const { next } = new Random(i + 3);
        for (let k = 0; k < 26; k++) {
          g.strokeStyle = `rgb(${next() < 0.7 ? "20 8 0" : "255 220 170"}/${0.05 + next() * 0.09})`;
          g.lineWidth = 1 + next() * 2.4;
          const at = y + next() * h;
          const bow = (next() - 0.5) * h * 0.3;
          g.beginPath();
          g.moveTo(0, at);
          g.bezierCurveTo(size * 0.3, at + bow, size * 0.7, at - bow, size, at);
          g.stroke();
        }
        // where one plank ends and the next begins
        const end = next() * size;
        g.fillStyle = "rgb(10 4 0/.55)";
        g.fillRect(end, y, 3, h);
        g.fillRect(0, y + h - 3, size, 3);
      });
      weather(g, 0.13, { cells: 5, octaves: 5, seed: 4 });
    },
    (g) => {
      g.fillStyle = "#aaa";
      g.fillRect(0, 0, size, size);
      weather(g, 0.12, { cells: 18, octaves: 4, seed: 6 });
      each((y, h) => {
        g.fillStyle = "#222";
        g.fillRect(0, y + h - 4, size, 4);
      });
    },
    { roughness: 0.5, bumpScale: 1, ...options },
  );
}

/** Lacquered or bare wood without a pattern of planks. */
export const lacquer = (colour: string, roughness = 0.45, grain = 0.16) =>
  matte("#fff", {
    roughness,
    map: paint(
      256,
      512,
      (g, w, h) => {
        g.fillStyle = colour;
        g.fillRect(0, 0, w, h);
        const { next } = new Random(colour.length + 5);
        for (let i = 0; i < 60; i++) {
          g.fillStyle = `rgb(0 0 0/${next() * grain * 0.6})`;
          g.fillRect(next() * w, 0, 1 + next() * 5, h);
        }
        weather(g, grain, { cells: 6, octaves: 5, seed: 2 });
      },
      [1, 1],
    ),
  });

/** Half-round tiles in rows, from the ridge down to the eaves. */
export const roofTiles = (hue: number, saturation: number, light: number) =>
  relief(
    256,
    256,
    (g, w, h) => {
      for (let x = 0; x < w; x++) {
        const across = ((x / w) * 4) % 1;
        const round = Math.sin(across * Math.PI);
        g.fillStyle = shade(light * lerp(0.42, 1.12, round), hue, saturation);
        g.fillRect(x, 0, 1, h);
      }
      g.fillStyle = "rgb(0 0 0/.34)";
      for (let y = 0; y < 5; y++) g.fillRect(0, (y * h) / 5, w, 5);
      weather(g, 0.26, { cells: 4, octaves: 5, seed: 11, tile: 256 });
    },
    (g, w, h) => {
      for (let x = 0; x < w; x++) {
        const grey = Math.round(255 * Math.sin((((x / w) * 4) % 1) * Math.PI));
        g.fillStyle = `rgb(${grey} ${grey} ${grey})`;
        g.fillRect(x, 0, 1, h);
      }
      g.fillStyle = "rgb(0 0 0/.6)";
      for (let y = 0; y < 5; y++) g.fillRect(0, (y * h) / 5, w, 7);
    },
    { roughness: 0.62, bumpScale: 5, side: THREE.DoubleSide },
  );

/** A door or window with a lattice in its upper half. */
export const lattice = (
  frame: string,
  behind: string,
  { panel = 0.36, cells = 7, glow = 0 } = {},
) => {
  const draw: Draw = (g, w, h) => {
    g.fillStyle = behind;
    g.fillRect(0, 0, w, h);
    const edge = w * 0.09;
    const low = h * (1 - panel);
    g.strokeStyle = frame;
    g.lineWidth = w * 0.022;
    const step = (w - 2 * edge) / cells;
    // a grid with a smaller square set into every second cell
    for (let y = edge, row = 0; y < low - edge * 0.5; y += step, row++) {
      for (let column = 0; column < cells; column++) {
        const x = edge + column * step;
        g.strokeRect(x, y, step, step);
        if ((row + column) % 2)
          g.strokeRect(x + step * 0.28, y + step * 0.28, step * 0.44, step * 0.44);
      }
    }
    g.fillStyle = frame;
    g.fillRect(0, 0, edge, h);
    g.fillRect(w - edge, 0, edge, h);
    g.fillRect(0, 0, w, edge);
    g.fillRect(0, low - edge, w, h - low + edge);
    if (panel) {
      g.strokeStyle = "rgb(0 0 0/.42)";
      g.lineWidth = w * 0.016;
      g.strokeRect(edge * 1.6, low + edge * 0.5, w - edge * 3.2, h - low - edge * 1.5);
      g.strokeRect(edge * 2.1, low + edge, w - edge * 4.2, h - low - edge * 2.5);
    }
  };
  const map = paint(256, 512, (g, w, h) => {
    draw(g, w, h);
    weather(g, 0.14, { cells: 5, octaves: 5, seed: 12 });
  });
  const material = matte("#fff", { map, roughness: 0.6 });
  if (glow) {
    material.emissive.set("#fff");
    material.emissiveMap = map;
    material.emissiveIntensity = glow;
  }
  return material;
};

/** Beams painted with bands and cloud scrolls, as under the eaves of a temple. */
export const paintedBeam = () =>
  matte("#fff", {
    roughness: 0.7,
    map: paint(
      1024,
      128,
      (g, w, h) => {
        g.fillStyle = "#1e5a63";
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 4; i++) {
          const x = (i * w) / 4;
          g.fillStyle = "#1f4a7a";
          g.fillRect(x + 70, 0, 116, h);
          g.fillStyle = "#a83a2a";
          g.fillRect(x + 92, 24, 72, h - 48);
          g.strokeStyle = "#e7dcbc";
          g.lineWidth = 5;
          g.strokeRect(x + 72, 4, 112, h - 8);
          for (const side of [0, 1]) {
            const cx = x + (side ? 214 : 42);
            g.lineWidth = 4;
            for (let r = 12; r < 44; r += 10) {
              g.strokeStyle = r % 20 ? "#cfe0d2" : "#d8a03a";
              g.beginPath();
              g.arc(cx, h / 2, r, side ? 1.6 : -1.5, side ? 4.7 : 1.6);
              g.stroke();
            }
          }
        }
        g.fillStyle = "#d8a03a";
        g.fillRect(0, 0, w, 5);
        g.fillRect(0, h - 5, w, 5);
        weather(g, 0.26, { cells: 5, octaves: 5, seed: 14 });
      },
      [1, 1],
    ),
  });
