/* The blocks and comic words are lettered in the page's own display font. */

let family = "sans-serif";

/** Waits for the font, but never long: a plain letter is better than a late game. */
export async function loadLettering() {
  const chosen = getComputedStyle(document.documentElement)
    .getPropertyValue("--font-display")
    .trim();
  if (!chosen) return;
  family = `${chosen}, sans-serif`;
  await Promise.race([
    document.fonts.load(`600 40px ${family}`).catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 1800)),
  ]);
}

export const lettering = (weight: number, size: number) => `${weight} ${size}px ${family}`;
