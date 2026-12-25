import { PI } from "../math";
import { lettering } from "../scene/lettering";
import { paint } from "../scene/parts";

/** The small pictures that particles are made of. White ones are coloured when they are used. */
export const createPictures = () => ({
  star: paint(96, 96, (g) => {
    g.translate(48, 50);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 18 : 41;
      const a = (i * PI) / 5 - PI / 2;
      g[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.lineJoin = "round";
    g.lineWidth = 9;
    g.strokeStyle = "#141852";
    g.stroke();
    g.fillStyle = "#ffd44f";
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = "#fff3c4";
    g.stroke();
  }),
  cloud: paint(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    r.addColorStop(0, "rgba(255,255,255,.95)");
    r.addColorStop(0.6, "rgba(255,255,255,.6)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }),
  ring: paint(128, 128, (g) => {
    g.lineWidth = 11;
    g.strokeStyle = "#fff8e4";
    g.beginPath();
    g.arc(64, 64, 52, 0, 7);
    g.stroke();
  }),
  nut: paint(64, 64, (g) => {
    g.translate(32, 32);
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      g[i ? "lineTo" : "moveTo"](Math.cos((i * PI) / 3) * 24, Math.sin((i * PI) / 3) * 24);
    }
    g.closePath();
    g.lineWidth = 5;
    g.strokeStyle = "#4a5670";
    g.fillStyle = "#c9d0da";
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(0, 0, 10, 0, 7);
    g.fillStyle = "#4a5670";
    g.fill();
  }),
  chip: paint(32, 32, (g) => {
    g.fillStyle = "#fff";
    g.beginPath();
    g.roundRect(3, 8, 26, 16, 4);
    g.fill();
  }),
  soap: paint(256, 256, (g) => {
    const c = 128;
    const r = g.createRadialGradient(c, c, 60, c, c, 122);
    r.addColorStop(0, "rgba(235,250,255,.12)");
    r.addColorStop(0.55, "rgba(190,235,255,.24)");
    r.addColorStop(0.78, "rgba(255,205,240,.45)");
    r.addColorStop(0.9, "rgba(160,215,255,.72)");
    r.addColorStop(0.965, "rgba(255,255,255,.98)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.beginPath();
    g.arc(c, c, 122, 0, 7);
    g.fill();
    g.lineCap = "round";
    g.strokeStyle = "rgba(255,255,255,.92)";
    g.lineWidth = 12;
    g.beginPath();
    g.arc(c, c, 96, 3.5, 4.35);
    g.stroke();
    g.beginPath();
    g.arc(c, c, 96, 4.6, 4.72);
    g.stroke();
    g.lineWidth = 7;
    g.strokeStyle = "rgba(255,255,255,.6)";
    g.beginPath();
    g.arc(c, c, 98, 0.35, 1.05);
    g.stroke();
  }),
  feather: paint(64, 64, (g) => {
    g.translate(32, 32);
    g.rotate(0.5);
    g.fillStyle = "#fffdf6";
    g.strokeStyle = "#cfd9ea";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 28);
    g.bezierCurveTo(-17, 12, -13, -20, 2, -28);
    g.bezierCurveTo(16, -16, 14, 12, 0, 28);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(0, 30);
    g.lineTo(1, -20);
    g.stroke();
  }),
  drop: paint(48, 64, (g) => {
    g.fillStyle = "#4fb3ff";
    g.beginPath();
    g.moveTo(24, 3);
    g.bezierCurveTo(30, 20, 44, 30, 44, 42);
    g.arc(24, 42, 20, 0, PI);
    g.bezierCurveTo(4, 30, 18, 20, 24, 3);
    g.fill();
    g.fillStyle = "rgb(255 255 255/.8)";
    g.beginPath();
    g.ellipse(16, 42, 5, 8, 0.3, 0, 7);
    g.fill();
  }),
  coin: paint(64, 64, (g) => {
    g.fillStyle = "#c97f1c";
    g.beginPath();
    g.arc(32, 32, 30, 0, 7);
    g.fill();
    g.fillStyle = "#ffc247";
    g.beginPath();
    g.arc(32, 32, 25, 0, 7);
    g.fill();
    g.fillStyle = "#fff1c9";
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * PI) / 5 - PI / 2;
      const r = i % 2 ? 7 : 15;
      g[i ? "lineTo" : "moveTo"](32 + Math.cos(a) * r, 33 + Math.sin(a) * r);
    }
    g.fill();
  }),
  thinRing: paint(192, 192, (g) => {
    g.lineWidth = 6;
    g.strokeStyle = "#fff";
    g.beginPath();
    g.arc(96, 96, 86, 0, 7);
    g.stroke();
  }),
  drip: paint(48, 64, (g) => {
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(24, 3);
    g.bezierCurveTo(30, 20, 44, 30, 44, 42);
    g.arc(24, 42, 20, 0, PI);
    g.bezierCurveTo(4, 30, 18, 20, 24, 3);
    g.fill();
  }),
  splat: paint(160, 160, (g) => {
    g.translate(80, 80);
    g.fillStyle = "#fff";
    g.beginPath();
    for (let i = 0; i < 22; i++) {
      const a = (i * PI) / 11;
      const r = i % 2 ? 34 + 9 * Math.sin(i * 2.3) : 60 + 13 * Math.sin(i * 1.7);
      g.quadraticCurveTo(
        Math.cos(a - 0.14) * r * 0.7,
        Math.sin(a - 0.14) * r * 0.7,
        Math.cos(a) * r,
        Math.sin(a) * r,
      );
    }
    g.closePath();
    g.fill();
    for (const [x, y, r] of [
      [62, -28, 8],
      [-58, 36, 9],
      [30, 64, 7],
      [-40, -58, 6],
    ]) {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
  }),
  puff: paint(192, 192, (g) => {
    for (const [x, y, r] of [
      [62, 112, 38],
      [126, 116, 40],
      [96, 140, 36],
      [70, 74, 36],
      [122, 70, 38],
      [96, 96, 46],
    ]) {
      drawPuff(g, x, y, r);
    }
  }),
  /** The heap of foam that swallows a robot. */
  heap: paint(384, 288, (g) => {
    const L: [number, number, number][] = [];
    for (let j = 0; j < 5; j++) {
      const n = [8, 8, 7, 5, 3][j];
      for (let i = 0; i < n; i++) {
        L.push([
          192 + (i - (n - 1) / 2) * (42 - j) + 9 * Math.sin(i * 5 + j * 3),
          244 -
            j * 46 +
            9 * Math.cos(i * 3 + j * 2) -
            (j ? 0 : 10 * Math.abs(i - (n - 1) / 2) ** 1.2 * -0.0),
          31 + 8 * Math.sin(i * 7 + j * 5) - (i === 0 || i === n - 1 ? 8 : 0),
        ]);
      }
    }
    L.sort((a, b) => a[1] - b[1]);
    for (const p of L) drawPuff(g, ...p);
  }),
  shadow: paint(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 3, 32, 32, 32);
    r.addColorStop(0, "rgba(30,24,50,.62)");
    r.addColorStop(0.55, "rgba(30,24,50,.28)");
    r.addColorStop(1, "rgba(30,24,50,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }),
});
export type Pictures = ReturnType<typeof createPictures>;
export type PictureId = keyof Pictures;

function drawPuff(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const light = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  light.addColorStop(0, "#ffffff");
  light.addColorStop(0.62, "#f3f9ff");
  light.addColorStop(1, "#bcd6ee");
  g.fillStyle = light;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
}

/** A comic word in a star burst: POW! */
export const paintWord = (t: string) =>
  paint(320, 220, (g) => {
    g.translate(160, 110);
    g.beginPath();
    for (let i = 0; i < 26; i++) {
      const r = i % 2 ? 0.74 : 1;
      const a = (i * PI) / 13;
      g[i ? "lineTo" : "moveTo"](Math.cos(a) * 150 * r, Math.sin(a) * 100 * r);
    }
    g.closePath();
    g.lineJoin = "round";
    g.lineWidth = 12;
    g.strokeStyle = "#141852";
    g.stroke();
    g.fillStyle = "#ffcf45";
    g.fill();
    g.rotate(-0.1);
    g.font = lettering(Math.min(60, Math.round(300 / t.length)));
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 15;
    g.strokeText(t, 0, 4);
    g.fillStyle = "#fff8ea";
    g.fillText(t, 0, 4);
  });
