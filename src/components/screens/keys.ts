import { useEffect, useEffectEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { clamp } from "@/game/math";

const STEPS: Partial<Record<string, readonly [right: number, down: number]>> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
};

/**
 * Moves the focus between the buttons of a group with the arrow keys.
 *
 * @param columns how many buttons there are in a row
 * @param onMove told which button has the focus now
 */
export function moveWithArrows(
  event: ReactKeyboardEvent<HTMLElement>,
  columns = 1,
  onMove?: (button: HTMLElement) => void,
) {
  const step = STEPS[event.key];
  if (!step) return;
  const buttons = [...event.currentTarget.querySelectorAll<HTMLElement>("button")];
  const at = buttons.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  event.preventDefault();
  event.stopPropagation();
  const next = buttons[clamp(at + step[0] + step[1] * columns, 0, buttons.length - 1)];
  next.focus();
  if (next !== buttons[at]) onMove?.(next);
}

/** Enter does the obvious thing of a screen, unless something else on it has the focus. */
export function useEnter(action: () => void) {
  const onEnter = useEffectEvent(action);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Enter" || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      // a focused button does its own thing, but a radio button has nothing to add
      const target = event.target as HTMLElement;
      if (target.tagName === "INPUT") return;
      if (target.tagName === "BUTTON" && target.role !== "radio") return;
      event.preventDefault();
      onEnter();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
