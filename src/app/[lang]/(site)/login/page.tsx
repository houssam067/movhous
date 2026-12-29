import type { Metadata } from "next";
import { pageI18n } from "@/frontend/lib/page";
import { pageMetadata } from "@/shared/lib/metadata";
import { EnterPage } from "../_enter/enter-page";

export async function generateMetadata({ params }: PageProps<"/[lang]/login">): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/login", title: t.account.logInTitle, index: false });
}

export default async function Page({ params, searchParams }: PageProps<"/[lang]/login">) {
  return <EnterPage kind="login" {...await pageI18n(params)} query={await searchParams} />;
}
