import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Scroll, type ScrollSize } from "../cloth/Scroll";
import { useClick } from "../game-context";
import { Button, IconButton } from "../ui/Button";
import type { IconName } from "../ui/icons";
import { Purse } from "../ui/Purse";
import { useEnter } from "./keys";
import s from "./Screen.module.css";

export interface ScreenAction {
  label: string;
  icon?: IconName;
  onSelect: () => void;
  /** It can still be pressed, but only to hear that it won't work. */
  disabled?: boolean;
}

interface ScreenProps {
  title: string;
  text?: ReactNode;
  onBack?: () => void;
  /** The first one is the obvious one: Enter picks it, and it stands out unless you are waiting for something. */
  actions?: readonly ScreenAction[];
  size?: ScrollSize;
  /** What is going on, right above the buttons. */
  status?: ReactNode;
  /** Your credits don't matter everywhere. */
  purse?: boolean;
  /** Something to look at instead of the title, which is still read out. */
  head?: ReactNode;
  /** Stays in place above the part that scrolls. */
  bar?: ReactNode;
  /** Scrolls back to the top when this changes. */
  page?: string;
  children?: ReactNode;
}

/** A menu with a heading above and buttons below. What is between them scrolls. */
export function Screen(props: ScreenProps) {
  const { title, text, onBack, actions = [], size, purse = true, head, bar, page, status } = props;
  const click = useClick();
  const select = ({ onSelect, disabled }: ScreenAction) => (disabled ? onSelect : click(onSelect));
  // pressing it twice shouldn't take back what you have just said
  useEnter(() => {
    if (!status && actions[0]) select(actions[0])();
  });

  // when a pressed button disappears, the keyboard goes on from the first one
  const footer = useRef<HTMLElement>(null);
  const hadFocus = useRef(false);
  useLayoutEffect(() => {
    if (hadFocus.current && document.activeElement === document.body) {
      footer.current?.querySelector("button")?.focus();
    }
  }, [actions.length]);

  return (
    <Scroll label={title} size={size}>
      {head ?? (
        <header className={s.head}>
          {onBack && <IconButton icon="back" label="Back" onClick={click(onBack)} />}
          <h2>{title}</h2>
          {purse && <Purse />}
        </header>
      )}
      {bar && <div className={s.bar}>{bar}</div>}
      <div className={s.page} key={page}>
        {text && <p className={s.text}>{text}</p>}
        {props.children}
      </div>
      {actions.length > 0 && (
        <footer
          ref={footer}
          className={s.actions}
          onFocus={() => (hadFocus.current = true)}
          onBlur={() => (hadFocus.current = false)}
        >
          {status && <div className={s.status}>{status}</div>}
          {actions.map((action, i) => (
            <Button
              key={i}
              look={i === 0 && !status ? "main" : "plain"}
              icon={action.icon}
              aria-disabled={action.disabled}
              onClick={select(action)}
            >
              {action.label}
            </Button>
          ))}
        </footer>
      )}
    </Scroll>
  );
}
