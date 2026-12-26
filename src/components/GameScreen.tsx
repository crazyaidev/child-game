"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Game } from "@/game/game";
import { cleanCode } from "@/game/online/rooms";
import { UiStore } from "@/game/ui-state";
import { GameContext } from "./game-context";
import { Announcer } from "./hud/Announcer";
import { Hud } from "./hud/Hud";
import { CurrentScreen } from "./screens/CurrentScreen";
import { LoadingScreen } from "./screens/LoadingScreen";
import { GiftNotice } from "./ui/GiftNotice";
import { VersusCard } from "./versus/VersusCard";

/** The code in an invitation link. It leaves the address bar, so reloading the page starts afresh. */
function takeInvitation() {
  const url = new URL(window.location.href);
  const code = cleanCode(url.searchParams.get("room") ?? "");
  if (!url.searchParams.has("room")) return "";
  url.searchParams.delete("room");
  window.history.replaceState(null, "", url);
  return code;
}

/** The canvas with everything on top of it. The game itself, with three.js, loads once the page is there. */
export function GameScreen() {
  const container = useRef<HTMLElement>(null);
  const [ui] = useState(() => new UiStore());
  const [game, setGame] = useState<Game | null>(null);

  useEffect(() => {
    const leaving = new AbortController();
    import("@/game/game")
      .then(({ Game }) => Game.start(container.current!, ui, leaving.signal))
      .then((game) => {
        // with NEXT_PUBLIC_DEBUG=1, the game can be reached from the browser's console
        if (process.env.NEXT_PUBLIC_DEBUG) Object.assign(window, { game });
        setGame(game);
      })
      .catch((error: unknown) => {
        if (leaving.signal.aborted) return;
        console.error(error);
        ui.set({
          failure: error instanceof Error && error.name === "NoWebGL" ? "no-webgl" : "download",
        });
      });
    return () => leaving.abort();
  }, [ui]);

  // it starts moving once its menu is there, so the camera is in the right place from the first picture on
  useEffect(() => {
    if (!game) return;
    const code = takeInvitation();
    if (code) game.online.goToDoor(code);
    game.run();
  }, [game]);

  const context = useMemo(() => ({ ui, game }), [ui, game]);
  return (
    <GameContext value={context}>
      <main ref={container}>
        {game ? (
          <>
            <Hud />
            <Announcer />
            <CurrentScreen />
            <VersusCard />
            <GiftNotice />
          </>
        ) : (
          <LoadingScreen />
        )}
      </main>
    </GameContext>
  );
}
