import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { useClick, useGame } from "../game-context";
import { Purse } from "../ui/Purse";

export interface MenuAction {
  label: string;
  onSelect: () => void;
  /** It can still be pressed, but only to hear that it won't work. */
  disabled?: boolean;
}

interface MenuProps {
  kind?: "title" | "shop";
  title: string;
  text: string;
  /** The first one is the obvious one: it stands out, and Enter picks it. */
  actions: readonly MenuAction[];
  actionsRef?: RefObject<HTMLDivElement | null>;
  /** Scrolls back to the top when this changes. */
  page?: string;
  children?: ReactNode;
  /** Goes below the buttons. */
  footer?: ReactNode;
}

/** The card that every menu sits on. */
export function Menu({
  kind,
  title,
  text,
  actions,
  actionsRef,
  page,
  children,
  footer,
}: MenuProps) {
  const game = useGame();
  const card = useRef<HTMLElement>(null);
  const Heading = kind === "title" ? "h1" : "h2";

  // the camera keeps the fighters clear of it
  useLayoutEffect(() => {
    game.watchMenu(card.current);
    return () => game.watchMenu(null);
  }, [game]);

  useLayoutEffect(() => {
    card.current?.scrollTo(0, 0);
  }, [page]);

  return (
    <section id="menu" className={kind} aria-label="Menu" ref={card}>
      <div id="head">
        <Purse />
        <Heading>{title}</Heading>
        <p>{text}</p>
      </div>
      {children}
      <Actions actions={actions} ref={actionsRef} />
      {footer}
    </section>
  );
}

function Actions({
  actions,
  ref,
}: {
  actions: readonly MenuAction[];
  ref?: RefObject<HTMLDivElement | null>;
}) {
  const own = useRef<HTMLDivElement>(null);
  const row = ref ?? own;
  const click = useClick();
  const game = useGame();
  const select = ({ onSelect, disabled }: MenuAction) =>
    disabled
      ? () => {
          game.sound.wake();
          onSelect();
        }
      : click(onSelect);

  const onEnter = useEffectEvent(select(actions[0]));
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Enter" || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      // a focused button does its own thing, but a radio button has nothing to add
      const target = event.target as HTMLElement;
      if (target.tagName === "BUTTON" && target.role !== "radio") return;
      event.preventDefault();
      onEnter();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // when a pressed button disappears, the keyboard goes on from the first one
  const hadFocus = useRef(false);
  const count = actions.length;
  useLayoutEffect(() => {
    if (hadFocus.current && document.activeElement === document.body) focusFirst(row.current);
  }, [count, row]);

  return (
    <div
      id="acts"
      ref={row}
      onFocus={() => (hadFocus.current = true)}
      onBlur={() => (hadFocus.current = false)}
    >
      {actions.map((action, i) => (
        <button key={i} aria-disabled={action.disabled} onClick={select(action)}>
          {action.label}
        </button>
      ))}
    </div>
  );
}

export const focusFirst = (row: HTMLElement | null) => row?.querySelector("button")?.focus();
