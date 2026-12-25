import { PI } from "../math";
import { paint } from "../scene/parts";

/** The small pictures that particles are made of. White ones are coloured when they are used. */
export const createPictures = () => ({
  /** The flare where a hit lands: long and short tongues of light. */
  flash: paint(256, 256, (g) => {
    g.translate(128, 128);
    const tongues = (count: number, long: number, wide: number, core: string, rim: string) => {
      for (let i = 0; i < count; i++) {
        const angle = (i * 2 * PI) / count + 0.5 * Math.sin(i * 7.3);
        const length = long * (0.62 + 0.38 * Math.abs(Math.sin(i * 4.7 + 1)));
        const shine = g.createLinearGradient(0, 0, length, 0);
        shine.addColorStop(0, core);
        shine.addColorStop(0.45, rim);
        shine.addColorStop(1, "rgba(255,120,30,0)");
        g.save();
        g.rotate(angle);
        g.fillStyle = shine;
        g.beginPath();
        g.moveTo(0, -wide);
        g.quadraticCurveTo(length * 0.4, -wide * 0.35, length, 0);
        g.quadraticCurveTo(length * 0.4, wide * 0.35, 0, wide);
        g.fill();
        g.restore();
      }
    };
    tongues(19, 122, 9, "rgba(255,226,150,1)", "rgba(255,160,48,.85)");
    tongues(11, 74, 11, "rgba(255,255,246,1)", "rgba(255,236,176,.9)");
    const heart = g.createRadialGradient(0, 0, 0, 0, 0, 46);
    heart.addColorStop(0, "rgba(255,255,255,1)");
    heart.addColorStop(0.5, "rgba(255,250,226,.92)");
    heart.addColorStop(1, "rgba(255,220,140,0)");
    g.fillStyle = heart;
    g.beginPath();
    g.arc(0, 0, 46, 0, 7);
    g.fill();
  }),
  /** One spark. It flies with its point ahead. */
  spark: paint(128, 24, (g) => {
    const shine = g.createLinearGradient(0, 0, 128, 0);
    shine.addColorStop(0, "rgba(255,150,40,0)");
    shine.addColorStop(0.6, "rgba(255,190,84,.95)");
    shine.addColorStop(0.88, "rgba(255,255,240,1)");
    shine.addColorStop(1, "rgba(255,255,240,0)");
    g.fillStyle = shine;
    g.beginPath();
    g.moveTo(0, 12);
    g.quadraticCurveTo(90, 1, 124, 12);
    g.quadraticCurveTo(90, 23, 0, 12);
    g.fill();
  }),
  /** A soft point of light. */
  ember: paint(48, 48, (g) => {
    const r = g.createRadialGradient(24, 24, 0, 24, 24, 23);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.3, "rgba(255,255,255,.8)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 48, 48);
  }),
  cloud: paint(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    r.addColorStop(0, "rgba(255,255,255,.95)");
    r.addColorStop(0.6, "rgba(255,255,255,.6)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }),
  ring: paint(256, 256, (g) => {
    const r = g.createRadialGradient(128, 128, 100, 128, 128, 126);
    r.addColorStop(0, "rgba(255,246,226,0)");
    r.addColorStop(0.6, "rgba(255,246,226,.24)");
    r.addColorStop(0.86, "rgba(255,252,240,.85)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.beginPath();
    g.arc(128, 128, 126, 0, 7);
    g.fill();
  }),
  /** A splinter of wood, broken along the grain. */
  splinter: paint(96, 32, (g) => {
    g.fillStyle = "#a9753f";
    g.beginPath();
    g.moveTo(2, 18);
    g.lineTo(30, 7);
    g.lineTo(74, 4);
    g.lineTo(94, 13);
    g.lineTo(66, 20);
    g.lineTo(80, 27);
    g.lineTo(26, 27);
    g.closePath();
    g.fill();
    g.strokeStyle = "#e6bf8a";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(14, 17);
    g.lineTo(78, 9);
    g.stroke();
    g.strokeStyle = "#6e4420";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(24, 24);
    g.lineTo(70, 24);
    g.stroke();
  }),
  /** A scrap of paper from a firecracker. */
  scrap: paint(40, 32, (g) => {
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(4, 6);
    g.lineTo(22, 3);
    g.lineTo(36, 11);
    g.lineTo(31, 27);
    g.lineTo(12, 29);
    g.closePath();
    g.fill();
  }),
  /** Air that strikes: crescents, one behind the other, that bulge to the right. */
  gust: paint(256, 256, (g) => {
    g.lineCap = "round";
    for (let i = 0; i < 7; i++) {
      const x = 26 + i * 25;
      const wide = 0.5 + 0.07 * i;
      const rim = g.createLinearGradient(0, 20, 0, 236);
      rim.addColorStop(0, "rgba(255,255,255,0)");
      rim.addColorStop(0.5, `rgba(255,255,255,${0.16 + 0.12 * i})`);
      rim.addColorStop(1, "rgba(255,255,255,0)");
      g.strokeStyle = rim;
      g.lineWidth = 3 + i * 1.7;
      g.beginPath();
      g.arc(x - 62, 128, 108, -wide, wide);
      g.stroke();
    }
  }),
  /** A bronze coin with a square hole. */
  coin: paint(96, 96, (g) => {
    g.translate(48, 48);
    g.fillStyle = "#6f4a14";
    g.beginPath();
    g.arc(0, 0, 46, 0, 7);
    g.fill();
    g.fillStyle = "#d8a03a";
    g.beginPath();
    g.arc(0, 0, 42, 0, 7);
    g.fill();
    g.strokeStyle = "#8d611d";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, 34, 0, 7);
    g.stroke();
    g.fillStyle = "#8d611d";
    g.fillRect(-14, -14, 28, 28);
    g.globalCompositeOperation = "destination-out";
    g.fillRect(-10, -10, 20, 20);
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
