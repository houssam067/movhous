"use client";

import Link from "next/link";
import { useState } from "react";
import { button } from "@/frontend/components/ui/button";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { useAccount } from "@/frontend/hooks/use-account";
import { changeAvatar, chooseProfile, deleteProfile, useProfiles } from "@/frontend/hooks/use-profiles";
import { useHydrated } from "@/frontend/hooks/use-stored-value";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { PROFILE_LIMIT, type AvatarId } from "@/shared/lib/profiles";
import { showToast } from "@/frontend/lib/toast";
import { AvatarFan } from "./avatar-fan";
import { AvatarPicker } from "./avatar-picker";

export function ChooseProfile() {
  const { lang, t } = useI18n();
  const hydrated = useHydrated();
  const account = useAccount();
  const { active, list } = useProfiles();
  const [confirming, setConfirming] = useState(false);
  /** The avatar being chosen for the profile in use, or null. */
  const [editing, setEditing] = useState<AvatarId | null>(null);
  const [busy, setBusy] = useState(false);
  const current = list.find((p) => p.id === active);

  const remove = async () => {
    if (!current) return;
    setConfirming(false);
    const failed = await deleteProfile(current.id);
    showToast(!failed ? fmt(t.profiles.deleted, { name: current.name }) : failed === "storage" ? t.toast.storageFailed : t.account.errors[failed]);
  };

  const save = async () => {
    if (!current || !editing || busy) return;
    setBusy(true);
    const failed = await changeAvatar(current.id, editing);
    setBusy(false);
    if (!failed) setEditing(null);
    showToast(!failed ? t.profiles.changed : failed === "storage" ? t.toast.storageFailed : t.account.errors[failed]);
  };

  return (
    <div className="page-x page-width min-h-[60svh] py-12">
      <PageHeading title={t.profiles.choose} text={`${t.profiles.chooseIntro} ${hydrated && account ? t.profiles.storedAccount : t.profiles.stored}`} />
      {!hydrated ? null : !current ? (
        <>
          <p className="mb-6 text-lg">{t.profiles.none}</p>
          <Link href={`/${lang}/profiles/new`} className={button("primary")}>{t.profiles.create}</Link>
        </>
      ) : editing ? (
        <div role="group" aria-label={t.profiles.change}>
          <AvatarPicker value={editing} onChange={setEditing} />
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button type="button" aria-disabled={busy} className={button("primary", "aria-disabled:opacity-60")} onClick={save}>{busy ? t.account.busy : t.profiles.saveAvatar}</button>
            <button type="button" className={button("ghost")} onClick={() => setEditing(null)}>{t.profiles.cancel}</button>
          </div>
        </div>
      ) : (
        <>
          <AvatarFan named legend={t.profiles.list} name="profile" value={active} onChange={(id) => { setConfirming(false); if (!chooseProfile(id)) showToast(t.toast.storageFailed); }} cards={list.map((p) => ({ value: p.id, avatar: p.avatar, label: p.name }))} />
          <p dir="auto" aria-live="polite" className="type-title mt-2 text-center text-2xl sm:text-3xl">{current.name}</p>
          {confirming ? (
            <div role="group" aria-label={fmt(t.profiles.delete, { name: current.name })} className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <p className="w-full text-center font-semibold">{fmt(t.profiles.confirm, { name: current.name })}</p>
              <button type="button" className={button("primary")} onClick={remove}>{t.profiles.confirmYes}</button>
              <button type="button" autoFocus className={button("ghost")} onClick={() => setConfirming(false)}>{t.profiles.cancel}</button>
            </div>
          ) : (
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link href={`/${lang}`} className={button("primary")}>{t.profiles.home}</Link>
              <button type="button" className={button("ghost")} onClick={() => setEditing(current.avatar)}>{t.profiles.change}</button>
              {list.length < PROFILE_LIMIT && <Link href={`/${lang}/profiles/new`} className={button("ghost")}>{t.profiles.add}</Link>}
              {/* An account keeps at least one. */}
              {(!account || list.length > 1) && <button type="button" className={button("outline")} onClick={() => setConfirming(true)}>{fmt(t.profiles.delete, { name: current.name })}</button>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
