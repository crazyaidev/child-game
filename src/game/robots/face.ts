import * as THREE from "three";

export type Expression = "idle" | "blink" | "angry" | "warn" | "hurt" | "win" | "off";

/** The little screen a robot has for a face. */
export class RobotFace {
  readonly canvas = document.createElement("canvas");
  readonly texture: THREE.CanvasTexture;
  private readonly g: CanvasRenderingContext2D;
  shown: Expression | null = null;

  constructor(private readonly light: string) {
    this.canvas.width = 160;
    this.canvas.height = 104;
    this.g = this.canvas.getContext("2d")!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
  }

  show(m: Expression) {
    if (m === this.shown) return;
    this.shown = m;
    const g = this.g;
    g.shadowBlur = 0;
    g.clearRect(0, 0, 160, 104);
    g.fillStyle = "#0f1a30";
    g.beginPath();
    g.roundRect(0, 0, 160, 104, 30);
    g.fill();
    const colour = m === "angry" || m === "warn" ? "#ff7a5c" : m === "off" ? "#4f6a86" : this.light;
    g.fillStyle = g.strokeStyle = g.shadowColor = colour;
    g.shadowBlur = m === "off" ? 0 : 12;
    g.lineWidth = 12;
    g.lineCap = g.lineJoin = "round";
    for (const s of [-1, 1]) {
      const x = 80 + 36 * s;
      const y = 53;
      const L = (...p: [number, number][]) => {
        g.beginPath();
        p.forEach(([a, b], i) => g[i ? "lineTo" : "moveTo"](x + a * s, y + b));
        g.stroke();
      };
      if (m === "idle") {
        g.beginPath();
        g.roundRect(x - 11, y - 21, 22, 42, 11);
        g.fill();
      } else if (m === "blink" || m === "off") {
        L([-12, m === "off" ? 8 : 4], [12, m === "off" ? 8 : 4]);
      } else if (m === "angry") {
        g.beginPath();
        g.moveTo(x - 13 * s, y - 4);
        g.lineTo(x + 14 * s, y - 20);
        g.lineTo(x + 14 * s, y + 14);
        g.lineTo(x - 13 * s, y + 14);
        g.closePath();
        g.fill();
        g.lineWidth = 6;
        g.stroke();
        g.lineWidth = 12;
      } else if (m === "warn") {
        L([0, -22], [0, 4]);
        g.beginPath();
        g.arc(x, y + 22, 7, 0, 7);
        g.fill();
      } else if (m === "hurt") L([11, -15], [-9, 0], [11, 15]);
      else if (m === "win") L([-14, 8], [0, -10], [14, 8]);
    }

    this.texture.needsUpdate = true;
  }
}
