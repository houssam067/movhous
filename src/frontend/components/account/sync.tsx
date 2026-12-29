"use client";

import { useEffect } from "react";
import { startSync } from "@/frontend/hooks/account-sync";
import { useI18n } from "@/frontend/i18n/provider";
import { showToast } from "@/frontend/lib/toast";

/** Keeps the lists of someone who is logged in up to date. Draws nothing. */
export function AccountSync({ signedIn }: { signedIn: boolean }) {
  const { t } = useI18n();
  useEffect(() => startSync({ signedIn, onSignedOut: () => showToast(t.account.ended) }), [signedIn, t]);
  return null;
}
