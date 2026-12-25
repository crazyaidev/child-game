import { useUi } from "../game-context";
import s from "./LoadingScreen.module.css";
import { Logo } from "./TitleScreen";

const LETTERS = 5;

/** The first thing on the page. It is there before the game, and before React. The logo is the loading bar. */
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
      >
        <Logo filled={failure ? 0 : Math.ceil((progress / 100) * LETTERS)} />
      </div>
      {!failure && <p>Setting up the playroom{progress > 0 && `, ${progress}%`}</p>}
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
