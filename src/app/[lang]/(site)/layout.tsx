import { BottomNav } from "@/frontend/components/layout/bottom-nav";
import { Footer } from "@/frontend/components/layout/footer";
import { Header } from "@/frontend/components/layout/header";
import { PageArea } from "@/frontend/components/layout/page-area";
import { SiteMark } from "@/frontend/components/layout/site-mark";
import { pageI18n } from "@/frontend/lib/page";

/** `modal` holds the details window. The not-found route shares this layout and has none. */
type Props = Omit<LayoutProps<"/[lang]">, "modal"> & { modal?: React.ReactNode };

export default async function SiteLayout({ children, modal, params }: Props) {
  const { lang, t } = await pageI18n(params);
  return (
    <>
      <Header />
      <main id="content" tabIndex={-1} className="page-light min-h-svh flex-1 outline-none"><PageArea>{children}</PageArea></main>
      <Footer lang={lang} t={t} />
      <BottomNav />
      <SiteMark />
      {modal}
    </>
  );
}
