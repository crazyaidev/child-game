/* The blocks and comic words are lettered in the loudest font of the page. */

let family = "sans-serif";

/** Waits for the font, but never long: a plain letter is better than a late game. */
export async function loadLettering() {
  const chosen = getComputedStyle(document.documentElement).getPropertyValue("--font-shout").trim();
  if (!chosen) return;
  family = `${chosen}, sans-serif`;
  await Promise.race([
    document.fonts.load(`400 40px ${family}`).catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 1800)),
  ]);
}

export const lettering = (size: number) => `400 ${size}px ${family}`;
