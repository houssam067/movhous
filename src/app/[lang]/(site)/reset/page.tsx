import type { Metadata } from "next";
import { ResetForm } from "@/frontend/components/account/reset-form";
import { AccountsUnavailable } from "@/frontend/components/account/unavailable";
import { pageI18n } from "@/frontend/lib/page";
import { pageMetadata } from "@/shared/lib/metadata";
import { accountsReady } from "@/backend/accounts/accounts";

export async function generateMetadata({ params }: PageProps<"/[lang]/reset">): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/reset", title: t.account.resetTitle, index: false });
}

export default async function Page({ params }: PageProps<"/[lang]/reset">) {
  const { lang, t } = await pageI18n(params);
  return (await accountsReady()) ? <ResetForm /> : <AccountsUnavailable lang={lang} t={t} />;
}
