import { Footer } from "@/frontend/components/layout/footer";
import { TheaterBar } from "@/frontend/components/layout/theater-bar";
import { pageI18n } from "@/frontend/lib/page";

export default async function TheaterLayout({ children, params }: LayoutProps<"/[lang]/theater">) {
  const { lang, t } = await pageI18n(params);
  return (
    <div className="lights-down flex min-h-dvh flex-col bg-ink">
      <TheaterBar />
      <div className="flex-1">{children}</div>
      <Footer lang={lang} t={t} />
    </div>
  );
}
