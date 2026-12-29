import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "@/frontend/components/account/forgot-form";
import { AccountsUnavailable } from "@/frontend/components/account/unavailable";
import { button } from "@/frontend/components/ui/button";
import { Notice } from "@/frontend/components/ui/notice";
import { pageI18n } from "@/frontend/lib/page";
import { pageMetadata } from "@/shared/lib/metadata";
import { accountsReady } from "@/backend/accounts/accounts";
import { resetWay } from "@/backend/accounts/reset";

export async function generateMetadata({ params }: PageProps<"/[lang]/forgot">): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/forgot", title: t.account.forgotTitle, index: false });
}

export default async function Page({ params }: PageProps<"/[lang]/forgot">) {
  const { lang, t } = await pageI18n(params);
  if (!(await accountsReady())) return <AccountsUnavailable lang={lang} t={t} />;
  if (resetWay() !== "off") return <ForgotForm />;
  return (
    <div className="page-x page-width min-h-[60svh]">
      <Notice as="h1" kind="error" title={t.account.forgotOffTitle} text={t.account.forgotOffText}>
        <Link href={`/${lang}/login`} className={button("primary")}>{t.account.backToLogin}</Link>
      </Notice>
    </div>
  );
}
