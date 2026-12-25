import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import type { Game } from "@/game/game";
import { INITIAL_UI, type Menu, type UiState, type UiStore } from "@/game/ui-state";

interface GameContextValue {
  ui: UiStore;
  /** Not there until the first fighter has loaded. */
  game: Game | null;
}

export const GameContext = createContext<GameContextValue | null>(null);

function useGameContext() {
  const value = useContext(GameContext);
  if (!value) throw new Error("This component belongs inside GameScreen");
  return value;
}

/** Something the game tells the interface. The component renders again only when it changes. */
export function useUi<T>(select: (state: UiState) => T): T {
  const { ui } = useGameContext();
  return useSyncExternalStore(
    ui.subscribe,
    () => select(ui.get()),
    () => select(INITIAL_UI),
  );
}

/** For components that only show once the game has started. */
export function useGame(): Game {
  const { game } = useGameContext();
  if (!game) throw new Error("The game hasn't started yet");
  return game;
}

/** Goes to another menu. The fight itself doesn't notice. */
export function useOpen() {
  const { ui } = useGameContext();
  return (menu: Menu) => ui.set({ menu });
}

/** Wraps what a button does, so it clicks. Browsers also need the press before they allow any sound. */
export function useClick() {
  const game = useGame();
  return useMemo(
    () => (action: () => void) => () => {
      game.sound.wake();
      game.sound.play("click");
      action();
    },
    [game],
  );
}
