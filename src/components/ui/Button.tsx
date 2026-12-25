import type { ComponentProps } from "react";
import s from "./Button.module.css";
import { cx } from "./class-names";
import { Icon } from "./Icon";
import type { IconName } from "./icons";

interface ButtonProps extends ComponentProps<"button"> {
  look?: "main" | "plain";
  icon?: IconName;
}

export function Button({ look = "plain", icon, className, children, ...props }: ButtonProps) {
  return (
    <button type="button" className={cx(s.button, s[look], className)} {...props}>
      {icon && <Icon name={icon} size={22} />}
      {children}
    </button>
  );
}

/** A square button with only a picture on it. */
export function IconButton({
  icon,
  label,
  className,
  ...props
}: Omit<ComponentProps<"button">, "children"> & { icon: IconName; label: string }) {
  return (
    <button type="button" className={cx(s.square, className)} aria-label={label} {...props}>
      <Icon name={icon} size={22} />
    </button>
  );
}
