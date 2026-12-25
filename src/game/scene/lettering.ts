/* Signs, scrolls and the characters behind a super move are written with a brush. The page brings the font along. */

let family = "serif";

/** Waits for the font, but never long: a plain letter is better than a late game. */
export async function loadLettering() {
  const chosen = getComputedStyle(document.documentElement).getPropertyValue("--font-brush").trim();
  if (!chosen) return;
  family = chosen;
  await Promise.race([
    document.fonts.load(`400 40px ${family}`, "八大宗師").catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 1800)),
  ]);
}

export const lettering = (size: number) => `400 ${size}px ${family}`;

/** Writes characters from top to bottom, the way a scroll is read. */
export function writeDown(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  pitch = 1.06,
) {
  g.font = lettering(size);
  g.textAlign = "center";
  g.textBaseline = "middle";
  [...text].forEach((sign, i) => g.fillText(sign, x, y + (i + 0.5) * size * pitch));
}
