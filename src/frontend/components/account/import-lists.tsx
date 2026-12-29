"use client";

import { useState } from "react";
import { Avatar } from "@/frontend/components/profiles/avatar";
import { button } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { importLists, importNow, setAsked } from "@/frontend/hooks/account-sync";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import type { AccountErrorCode } from "@/shared/lib/account";
import type { ImportSource } from "@/shared/lib/sync";
import { showToast } from "@/frontend/lib/toast";

/** Offers to add the lists of this browser to the account, and says where each one goes. */
export function ImportLists({ onDone, onRefuse = onDone }: { onDone: () => void; onRefuse?: (() => void) | null }) {
  const { t } = useI18n();
  const [plan] = useState(importNow);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AccountErrorCode | null>(null);

  const bring = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const failed = await importLists();
    setBusy(false);
    if (failed) return setError(failed);
    showToast(t.account.imported);
    onDone();
  };
  const row = ({ name, avatar, entries }: ImportSource, where: string) => (
    <li key={name ?? ""} className="flex min-h-18 items-center gap-4 border-t border-line py-3 first:border-t-0">
      {avatar ? <Avatar id={avatar} className="size-11 shrink-0 rounded-full" /> : <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-raise"><Icon name="user" className="size-6" /></span>}
      <span className="min-w-0">
        <span className="block truncate font-bold">{name ?? t.account.importUnnamed}</span>
        <span className="block text-sm text-mute">{entries.length === 1 ? t.account.importOne : fmt(t.account.importMany, { n: entries.length })}. {where}</span>
      </span>
    </li>
  );

  return (
    <div className="max-w-2xl">
      <ul className="rounded-panel border border-line bg-pit px-5">
        {plan.bring.map(({ source, target }) => row(source, target ? fmt(t.account.importInto, { name: target.name }) : t.account.importNew))}
        {plan.left.map((source) => row(source, t.account.importNoRoom))}
      </ul>
      {error && <p role="alert" className="mt-4 font-semibold">{t.account.errors[error]}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" aria-disabled={busy} className={button("primary", "aria-disabled:opacity-60")} onClick={bring}>{busy ? t.account.busy : t.account.importYes}</button>
        {onRefuse && <button type="button" className={button("ghost")} onClick={() => { setAsked(); onRefuse(); }}>{t.account.importNo}</button>}
      </div>
    </div>
  );
}
