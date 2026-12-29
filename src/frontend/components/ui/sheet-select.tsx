"use client";

import { useState } from "react";
import { field } from "./button";
import { Icon } from "./icons";
import type { Option } from "./select";
import { Sheet } from "./sheet";

interface Props {
  label: string;
  options: Option[];
  value: string;
  disabled?: boolean;
  onChoose: (value: string) => void;
  className?: string;
}

/** A list to choose from that opens as a sheet, for phones. Wider screens use Select. */
export function SheetSelect({ label, options, value, disabled, onChoose, className = "" }: Props) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((o) => o.value === value)?.label ?? "";
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-label={`${label}: ${chosen}`} disabled={disabled} onClick={() => setOpen(true)} className={`${field} flex items-center justify-between gap-2 ps-3.5 pe-3 text-start ${className}`}>
        <span className="truncate">{chosen}</span>
        <Icon name="down" className="size-5 shrink-0 text-mute" />
      </button>
      {open && (
        <Sheet title={label} onClose={() => setOpen(false)}>
          <ul className="-mx-3">
            {options.map((o) => (
              <li key={o.value}>
                <button
                  type="button"
                  aria-pressed={o.value === value}
                  autoFocus={o.value === value}
                  onClick={(event) => {
                    event.currentTarget.closest("dialog")?.close();
                    if (o.value !== value) onChoose(o.value);
                  }}
                  className="flex min-h-12 w-full items-center justify-between gap-4 rounded-md px-3 text-start font-semibold text-mute transition-colors active:bg-raise aria-pressed:text-snow"
                >
                  {o.label}
                  {o.value === value && <Icon name="check" className="size-5 shrink-0 text-accent" />}
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </>
  );
}
