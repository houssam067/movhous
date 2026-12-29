import type { SelectHTMLAttributes } from "react";
import { field } from "./button";
import { Icon } from "./icons";

export interface Option {
  value: string;
  label: string;
}

export function Select({ label, options, className = "", ...rest }: { label: string; options: Option[] } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm text-mute">{label}</span>
      <span className="group/select relative block">
        <select {...rest} className={`${field} appearance-none truncate ps-3.5 pe-10`}>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <Icon name="down" className="pointer-events-none absolute end-3 top-1/2 size-5 -translate-y-1/2 text-mute transition-colors group-hover/select:text-snow" />
      </span>
    </label>
  );
}
