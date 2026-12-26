import { useEffect } from "react";
import type { GiftNews } from "@/game/secret/gift";
import cloth from "../cloth/cloth.module.css";
import { useGame, useUi } from "../game-context";
import { cx } from "./class-names";
import s from "./GiftNotice.module.css";

/** How long it stays, in milliseconds. */
const STAYS = 9000;

const WORDS: Record<GiftNews, string> = {
  ready: "Your hidden technique is ready on this device.",
  broken: "This link isn’t complete. Copy all of it, and open it again.",
  insecure: "This link only works on an address that starts with https.",
};

/** Whoever has just opened his code learns what became of it. Nobody else ever sees this. */
export function GiftNotice() {
  const { ui } = useGame();
  const news = useUi((state) => state.news);
  useEffect(() => {
    if (!news) return;
    const timer = window.setTimeout(() => ui.set({ news: null }), STAYS);
    return () => window.clearTimeout(timer);
  }, [news, ui]);
  if (!news) return null;
  return (
    <button type="button" className={s.notice} role="status" onClick={() => ui.set({ news: null })}>
      <span className={cx(cloth.seal, s.seal)} aria-hidden>
        月
      </span>
      {WORDS[news]}
    </button>
  );
}
