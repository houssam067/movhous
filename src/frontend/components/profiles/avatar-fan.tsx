"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Icon } from "@/frontend/components/ui/icons";
import type { AvatarId } from "@/shared/lib/profiles";
import { Avatar } from "./avatar";

export interface FanCard {
  value: string;
  avatar: AvatarId;
  label: string;
}

interface Props {
  legend: string;
  name: string;
  cards: FanCard[];
  value: string;
  onChange: (value: string) => void;
  /** Writes the label on each card. */
  named?: boolean;
}

/** Places a card between -1 and 1 along its row. */
const along = (i: number, count: number) => (count < 2 ? 0 : (i / (count - 1)) * 2 - 1);

/** The stack is drawn first and opens when the page has come to rest, so the cards never stutter while it loads. */
function useOpened() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const start = () => setOpen(true);
    if (!("requestIdleCallback" in window)) {
      const timer = setTimeout(start, 200);
      return () => clearTimeout(timer);
    }
    const idle = requestIdleCallback(start, { timeout: 1000 });
    return () => cancelIdleCallback(idle);
  }, []);
  return open;
}

/** Where the cards of a hand lie: all in one row, or in two on a narrow screen. */
function layout(count: number) {
  const rows = count > 4 ? 2 : 1;
  const perRow = Math.ceil(count / rows);
  const card = (i: number) => {
    const row = Math.floor(i / perRow);
    const inRow = row ? count - perRow : perRow;
    return { "--i": i, "--row": row, "--c1": along(i, count), "--c2": along(i - row * perRow, inRow) * (perRow > 1 ? (inRow - 1) / (perRow - 1) : 0) } as CSSProperties;
  };
  return { hand: { "--rows": rows, "--n1": count - 1, "--n2": perRow - 1 } as CSSProperties, card };
}

/** Avatars as a hand of cards. Underneath they are plain radio buttons, so the arrow keys work by themselves. */
export function AvatarFan({ legend, name, cards, value, onChange, named = false }: Props) {
  const open = useOpened();
  const { hand, card: place } = layout(cards.length);
  return (
    <fieldset className="fan min-w-0">
      <legend className="sr-only">{legend}</legend>
      <div className="fan-hand" data-open={open || undefined} style={hand}>
        {cards.map((card, i) => {
          return (
            <label key={card.value} className="fan-card cursor-pointer" style={place(i)}>
              <input type="radio" name={name} value={card.value} checked={card.value === value} onChange={() => onChange(card.value)} aria-label={card.label} className="peer sr-only" />
              <span className="relative block size-full overflow-hidden rounded-poster shadow-lg ring-1 ring-black/40 peer-checked:ring-3 peer-checked:ring-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-snow">
                <Avatar id={card.avatar} className={`size-full ${named ? "pb-6 sm:pb-8" : ""}`} />
                {named && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 truncate bg-black px-1.5 py-1 text-center text-xs font-bold text-white sm:py-1.5 sm:text-sm">{card.label}</span>}
                {card.value === value && <span className="absolute end-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-accent text-white sm:size-6"><Icon name="check" className="size-3.5 sm:size-4" /></span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
