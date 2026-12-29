"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { ClickLight } from "@/frontend/components/motion/click-light";
import { chip } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { useI18n } from "@/frontend/i18n/provider";
import { lookId, type Look, type LookPart } from "@/shared/lib/look";
import { Avatar } from "./avatar";
import { GROUND, HAIR, SHIRT, SKIN } from "./look-art";

const TABS = [
  { name: "face", parts: ["skin", "eyes", "mouth", "beard"] },
  { name: "hairTab", parts: ["hair", "hairColor"] },
  { name: "extras", parts: ["extra"] },
  { name: "colors", parts: ["shirt", "ground"] },
] as const satisfies readonly { name: string; parts: readonly LookPart[] }[];

/** Parts that are only a colour are chosen from dots. */
const COLORS: Partial<Record<LookPart, readonly string[]>> = { skin: SKIN.map(([color]) => color), hairColor: HAIR, shirt: SHIRT, ground: GROUND };

/** A face put together part by part. The large one on the stage changes with every choice. */
export function AvatarBuilder({ look, onChange }: { look: Look; onChange: (look: Look) => void }) {
  const { t } = useI18n();
  const text = t.profiles.look;
  const id = useId();
  const [tab, setTab] = useState(0);
  const tabs = useRef<HTMLDivElement>(null);
  const avatar = lookId(look);
  /** Glasses would hide the eyes that are to be compared. */
  const bare = TABS[tab].name === "face" ? { extra: 0 } : {};

  const turn = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -step : step;
    const next = (tab + forward + TABS.length) % TABS.length;
    setTab(next);
    (tabs.current?.children[next] as HTMLElement | undefined)?.focus();
  };

  return (
    <div className="builder overflow-hidden rounded-panel border border-line bg-pit">
      <ClickLight className="lights-down flex justify-center bg-ink pt-6">
        <span aria-hidden="true" className="builder-floor" />
        {/* A new key plays the small bounce again. */}
        <span key={avatar} className="builder-figure relative z-[2] block w-40 overflow-hidden rounded-t-full ring-1 ring-white/10 sm:w-48"><Avatar id={avatar} className="aspect-square w-full" /></span>
      </ClickLight>
      <div ref={tabs} role="tablist" aria-label={text.tabs} onKeyDown={turn} className="tabs flex gap-2 overflow-x-auto border-b border-line p-3">
        {TABS.map(({ name }, i) => (
          <button key={name} id={`${id}-tab-${i}`} type="button" role="tab" aria-selected={i === tab} aria-controls={`${id}-panel`} tabIndex={i === tab ? 0 : -1} onClick={() => setTab(i)} className={`${chip} shrink-0 aria-selected:border-snow aria-selected:bg-snow aria-selected:text-ink`}>{text[name]}</button>
        ))}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${tab}`} className="space-y-5 p-4">
        {TABS[tab].parts.map((part) => (
          <fieldset key={part} className="rise min-w-0">
            <legend className="mb-2 font-semibold">{text.parts[part]}</legend>
            <div className="flex flex-wrap gap-2">
              {text.options[part].map((name, i) => {
                const color = COLORS[part]?.[i];
                return (
                  <label key={name} title={name} className="builder-choice press relative cursor-pointer">
                    <input type="radio" name={`${id}-${part}`} checked={look[part] === i} onChange={() => onChange({ ...look, [part]: i })} aria-label={name} className="peer sr-only" />
                    <span className={`block overflow-hidden ring-1 ring-snow/20 peer-checked:ring-3 peer-checked:ring-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-snow ${color ? "size-11 rounded-full" : "size-15 rounded-md"}`} style={color ? { background: color } : undefined}>
                      {!color && <Avatar id={lookId({ ...look, ...bare, [part]: i })} className="size-full" />}
                    </span>
                    {look[part] === i && <span aria-hidden="true" className="scale-in absolute -end-1 -top-1 flex size-5 items-center justify-center rounded-full bg-accent text-white"><Icon name="check" className="size-3.5" /></span>}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
    </div>
  );
}
