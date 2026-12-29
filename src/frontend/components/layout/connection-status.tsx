"use client";

import { useCallback, useId, useRef, useState } from "react";
import { button } from "@/frontend/components/ui/button";
import { useConnection } from "@/frontend/hooks/use-connection";
import { useDismiss } from "@/frontend/hooks/use-dismiss";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { median } from "@/frontend/lib/connection";
import { pingTime } from "@/frontend/lib/ping-line";
import { PingLine, PingNumber, PingSignal } from "./ping-signal";

/** A live signal line with the milliseconds the connection takes to answer. A press opens what that means. */
export function ConnectionStatus({ className = "" }: { className?: string }) {
  const { lang, t } = useI18n();
  const { connection, history, count, testing, test } = useConnection();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useDismiss(root, open, useCallback((reason) => {
    setOpen(false);
    if (reason === "escape") trigger.current?.focus();
  }, []));

  const state = connection?.state;
  const words = !state ? t.connection.testing : connection.ms === null ? t.connection.states[state] : fmt(t.connection.reading, { state: t.connection.states[state], time: Object.values(pingTime(connection.ms, lang)).join(" ") });

  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        ref={trigger}
        type="button"
        aria-label={fmt(t.connection.label, { state: words })}
        title={fmt(t.connection.label, { state: words })}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        dir="ltr"
        className="inline-flex h-11 min-w-11 items-center justify-center gap-1 whitespace-nowrap rounded-full px-2 text-sm max-sm:px-1 max-[359px]:px-0 font-semibold transition-colors hover:bg-snow/15"
      >
        {/* The narrowest phones have room for one of the two. */}
        <PingSignal connection={connection} history={history} count={count} className={`w-7 sm:w-8 xl:w-11 ${state === "offline" ? "" : "max-[359px]:hidden"}`} />
        {state === "offline" ? <span aria-hidden="true" className="max-[359px]:hidden">{t.connection.states.offline}</span> : <PingNumber ms={connection?.ms ?? null} lang={lang} />}{" "}
        {state === "slow" && <span aria-hidden="true" className="max-xl:hidden">{t.connection.states.slow}</span>}
      </button>
      {/* Only bad news is read out. */}
      <span role="status" className="sr-only">{state === "slow" || state === "offline" ? t.connection.notes[state] : ""}</span>
      <div id={id} hidden={!open} className="drop lights-up absolute end-0 top-13 z-50 w-72 rounded-panel border border-line bg-pit p-4 shadow-2xl max-sm:fixed max-sm:inset-x-4 max-sm:top-16 max-sm:w-auto">
        <p className="font-bold">{words}</p>
        {history.length > 1 && state !== "offline" && (
          <>
            <PingLine connection={connection} history={history} large className="my-3 h-auto w-full" />
            <dl className="mb-3 grid grid-cols-3 border-y border-line py-2 text-sm">
              {([["lowest", Math.min(...history)], ["middle", median(history)], ["highest", Math.max(...history)]] as const).map(([name, ms]) => (
                <div key={name}><dt className="text-mute">{t.connection[name]}</dt><dd className="font-semibold tabular-nums"><bdi dir="ltr">{ms} ms</bdi></dd></div>
              ))}
            </dl>
          </>
        )}
        <p className="mt-1 text-sm text-mute">{state && t.connection.notes[state]} {state !== "offline" && t.connection.about}</p>
        <button type="button" className={button("ghost", "mt-3 w-full")} aria-disabled={testing} onClick={() => !testing && test()}>{testing ? t.connection.testing : t.connection.again}</button>
      </div>
    </div>
  );
}
