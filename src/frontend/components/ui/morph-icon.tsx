import { Icon, type IconName } from "./icons";

/** One drawing turns into another. Both are there, so the styles carry one into the other. */
export function MorphIcon({ from, to, on, className = "size-5" }: { from: IconName; to: IconName; on: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={`morph ${className}`} data-on={on || undefined}>
      <Icon name={from} className="size-full" />
      <Icon name={to} className="size-full" />
    </span>
  );
}
