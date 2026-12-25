import { ICONS, type IconName } from "./icons";

export function Icon({ name, size = 24 }: { name: IconName; size?: number | string }) {
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} fill="currentColor" aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  );
}
