import type { CSSProperties } from "react";
import { useUi } from "../game-context";
import s from "./LoadingScreen.module.css";

const NAME = [..."八大宗師"];

/** The first thing on the page. It is there before the game, and before React. A brush writes the name meanwhile. */
export function LoadingScreen() {
  const failure = useUi((state) => state.failure);
  const progress = useUi((state) => state.progress);
  return (
    <section className={s.loading} aria-label="Loading">
      <div
        role={failure ? undefined : "progressbar"}
        aria-label="Loading"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        className={s.name}
        style={{ "--written": failure ? 0 : progress / 100 } as CSSProperties}
      >
        <span lang="zh-Hant" aria-hidden>
          {NAME.map((sign) => (
            <b key={sign}>{sign}</b>
          ))}
        </span>
        <h1>Eight Masters</h1>
      </div>
      {!failure && <p>Loading{progress > 0 && `, ${progress}%`}</p>}
      {failure === "no-webgl" && (
        <p role="alert">
          This browser can’t draw 3D. Try another one, or turn on hardware acceleration.
        </p>
      )}
      {failure === "download" && (
        <p role="alert">The game didn’t load. Reload the page to try again.</p>
      )}
      <noscript>
        <p>The game needs JavaScript. Turn it on and reload the page.</p>
      </noscript>
    </section>
  );
}
