import type { KeyboardEvent } from "react";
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
  event: KeyboardEvent<HTMLElement>,
  columns = 1,
  onMove?: (button: HTMLElement) => void,
) {
  const step = STEPS[event.key];
  if (!step) return;
  const buttons = [...event.currentTarget.children] as HTMLElement[];
  const at = buttons.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  event.preventDefault();
  event.stopPropagation();
  const next = buttons[clamp(at + step[0] + step[1] * columns, 0, buttons.length - 1)];
  next.focus();
  if (next !== buttons[at]) onMove?.(next);
}
