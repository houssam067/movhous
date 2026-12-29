import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountPage } from "@/frontend/components/account/account-page";
import { AccountsUnavailable } from "@/frontend/components/account/unavailable";
import { pageI18n } from "@/frontend/lib/page";
import { pageMetadata } from "@/shared/lib/metadata";
import { hasPassword } from "@/backend/accounts/accounts";
import { currentUser } from "@/backend/accounts/current";

export async function generateMetadata({ params }: PageProps<"/[lang]/account">): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/account", title: t.account.title, index: false });
}

export default async function Page({ params }: PageProps<"/[lang]/account">) {
  const { lang, t } = await pageI18n(params);
  const user = await currentUser();
  if (user === "off") return <AccountsUnavailable lang={lang} t={t} />;
  if (!user) redirect(`/${lang}/login?next=/${lang}/account`);
  return <AccountPage email={user.email} hasPassword={await hasPassword(user)} />;
}
