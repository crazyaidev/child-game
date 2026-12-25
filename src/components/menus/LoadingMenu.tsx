import { useUi } from "../game-context";

/** The first thing on the page. It is there before the game, and before React. */
export function LoadingMenu() {
  const failure = useUi((state) => state.failure);
  const progress = useUi((state) => state.progress);
  return (
    <section id="menu" aria-label="Menu">
      <div id="head">
        <h1>Bear Hoodie Brawl</h1>
        <p>Three wind-up robots have taken over the playroom. Knock the wind out of them.</p>
      </div>
      {failure === "no-webgl" && (
        <p role="alert">
          This browser can’t draw 3D. Try another one, or turn on hardware acceleration.
        </p>
      )}
      {failure === "download" && (
        <p role="alert">The game didn’t load. Reload the page to try again.</p>
      )}
      {!failure && (
        <>
          <p>Loading the playroom{progress > 0 && `, ${progress}%`}</p>
          <div
            id="bar"
            role="progressbar"
            aria-label="Loading"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <i style={{ width: `${progress}%` }} />
          </div>
        </>
      )}
      <noscript>
        <p>The game needs JavaScript. Turn it on and reload the page.</p>
      </noscript>
    </section>
  );
}
