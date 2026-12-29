"use client";

import { usePathname, useRouter } from "next/navigation";
import { useI18n } from "@/frontend/i18n/provider";
import { showToast } from "@/frontend/lib/toast";
import { logOut } from "./account-sync";

/** Logs out and says so. When the server cannot be reached, it says that the person is still logged in. */
export function useLogOut() {
  const { lang, t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  return async () => {
    if (await logOut()) return showToast(t.account.stillIn);
    showToast(t.account.left);
    // The account page belongs to someone who is logged in.
    if (pathname === `/${lang}/account`) router.push(`/${lang}`);
  };
}
