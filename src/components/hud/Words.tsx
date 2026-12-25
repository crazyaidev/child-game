import { useState } from "react";
import { useUi } from "../game-context";

/** The big words in the middle, and the combo counter at the side. */
export function Words() {
  const banner = useUi((state) => state.banner);
  return (
    <>
      <div id="call" aria-live="polite">
        {banner.text && <span key={banner.id}>{banner.text}</span>}
      </div>
      <Callout />
    </>
  );
}

function Callout() {
  const text = useUi((state) => state.callout);
  // the last words stay while they fade out
  const [last, setLast] = useState(text);
  if (text && text !== last) setLast(text);
  return (
    <div id="combo" className={text ? "on" : undefined}>
      {text || last}
    </div>
  );
}
