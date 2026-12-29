"use client";

import { useState } from "react";
import { button } from "@/frontend/components/ui/button";
import { MorphIcon } from "@/frontend/components/ui/morph-icon";
import { useI18n } from "@/frontend/i18n/provider";
import { DEFAULT_LOOK, lookId, parseLook, type Look } from "@/shared/lib/look";
import { AVATARS, isReady, type AvatarId } from "@/shared/lib/profiles";
import { AvatarBuilder } from "./avatar-builder";
import { AvatarFan } from "./avatar-fan";

/** A ready-made card, or a face of one's own. What was made stays while someone looks at the cards. */
export function AvatarPicker({ value, onChange }: { value: AvatarId; onChange: (value: AvatarId) => void }) {
  const { t } = useI18n();
  const [made, setMade] = useState<Look>(() => parseLook(value) ?? DEFAULT_LOOK);
  const [card, setCard] = useState<AvatarId>(isReady(value) ? value : AVATARS[0]);
  const look = parseLook(value);

  return (
    <div>
      {look ? (
        <div className="rise mx-auto max-w-xl"><AvatarBuilder look={look} onChange={(next) => { setMade(next); onChange(lookId(next)); }} /></div>
      ) : (
        <AvatarFan legend={t.profiles.avatar} name="avatar" value={value} onChange={(next) => { setCard(next as AvatarId); onChange(next as AvatarId); }} cards={AVATARS.map((id) => ({ value: id, avatar: id, label: t.profiles.avatars[id] }))} />
      )}
      <p aria-live="polite" className="type-title mt-3 text-center text-xl sm:text-2xl">{isReady(value) ? t.profiles.avatars[value] : t.profiles.own}</p>
      <div className="mt-4 text-center">
        <button type="button" className={button("ghost")} onClick={() => onChange(look ? card : lookId(made))}>
          <MorphIcon from="user" to="cards" on={Boolean(look)} />
          {look ? t.profiles.ready : t.profiles.make}
        </button>
      </div>
    </div>
  );
}
