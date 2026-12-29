import type { Metadata } from "next";
import { pageI18n } from "@/frontend/lib/page";
import { pageMetadata } from "@/shared/lib/metadata";
import { EnterPage } from "../_enter/enter-page";

export async function generateMetadata({ params }: PageProps<"/[lang]/signup">): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/signup", title: t.account.signUpTitle, index: false });
}

export default async function Page({ params, searchParams }: PageProps<"/[lang]/signup">) {
  return <EnterPage kind="signup" {...await pageI18n(params)} query={await searchParams} />;
}
