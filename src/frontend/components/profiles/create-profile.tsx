"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { button, field } from "@/frontend/components/ui/button";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { useAccount } from "@/frontend/hooks/use-account";
import { createProfile, useProfiles } from "@/frontend/hooks/use-profiles";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { AVATARS, cleanName, NAME_LIMIT, PROFILE_LIMIT, type AvatarId } from "@/shared/lib/profiles";
import { showToast } from "@/frontend/lib/toast";
import { AvatarPicker } from "./avatar-picker";

export function CreateProfile() {
  const { lang, t } = useI18n();
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const account = useAccount();
  const { list } = useProfiles();
  const [avatar, setAvatar] = useState<AvatarId>(AVATARS[0]);
  const [name, setName] = useState("");
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const full = list.length >= PROFILE_LIMIT;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!cleanName(name)) {
      setMissing(true);
      input.current?.focus();
      return;
    }
    setBusy(true);
    const failed = await createProfile(name, avatar);
    setBusy(false);
    if (failed) return showToast(failed === "storage" ? t.toast.storageFailed : t.account.errors[failed]);
    showToast(fmt(t.profiles.created, { name: cleanName(name) }));
    router.push(`/${lang}`);
  };

  return (
    <div className="page-x page-width py-12">
      <PageHeading title={t.profiles.create} text={`${t.profiles.createIntro} ${account ? t.profiles.storedAccount : t.profiles.stored}`} />
      {full ? (
        <>
          <p className="mb-6 text-lg">{account ? t.account.errors.full : fmt(t.profiles.full, { n: PROFILE_LIMIT })}</p>
          <Link href={`/${lang}/profiles`} className={button("primary")}>{t.profiles.choose}</Link>
        </>
      ) : (
        <form onSubmit={submit} noValidate>
          <AvatarPicker value={avatar} onChange={setAvatar} />
          <div className="mx-auto mt-8 max-w-md">
            <label htmlFor={id} className="mb-2 block font-semibold">{t.profiles.name}</label>
            <input
              ref={input}
              id={id}
              type="text"
              value={name}
              maxLength={NAME_LIMIT}
              autoComplete="off"
              aria-invalid={missing || undefined}
              aria-describedby={missing ? `${id}-error` : undefined}
              onChange={(event) => { setName(event.target.value); setMissing(false); }}
              className={`${field} px-4`}
            />
            {missing && <p id={`${id}-error`} role="alert" className="mt-2 font-semibold text-snow">{t.profiles.nameMissing}</p>}
            {!list.length && <p className="mt-3 text-mute">{t.profiles.first}</p>}
            <button type="submit" aria-disabled={busy} className={button("primary", "mt-6 w-full")}>{t.profiles.save}</button>
          </div>
        </form>
      )}
    </div>
  );
}
