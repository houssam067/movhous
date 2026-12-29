"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect } from "react";
import { useInPage } from "@/frontend/components/layout/page-area";
import { BannerPageSkeleton, CalendarSkeleton, DetailsSkeleton, EpisodesSkeleton, GridSkeleton, Skeleton } from "@/frontend/components/ui/skeleton";
import { useHydrated } from "@/frontend/hooks/use-stored-value";
import { useI18n } from "@/frontend/i18n/provider";

/** Each kind of page waits in its own shape, so little moves when it arrives. */
export default function Loading() {
  const { t } = useI18n();
  const path = usePathname().replace(/^\/\w+/, "");
  /** Next.js also shows this file for a moment where the details window will be. The page behind it must stay as it is. */
  const inPage = useInPage();
  const label = t.common.loading;
  /** False when the browser opened this address itself. It then puts the scroll position back on its own. */
  const followed = useHydrated();

  // Next.js returns to the top only when the page itself arrives. Until then people would look at the footer.
  useLayoutEffect(() => {
    if (followed && inPage) window.scrollTo({ top: 0, behavior: "instant" });
    // Only once, with the value of the first drawing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!inPage) return null;
  if (/^\/(movies|tv|anime|new)$/.test(path)) return <BannerPageSkeleton label={label} />;
  if (/^\/(movie|tv)\/[^/]+$/.test(path)) return <DetailsSkeleton label={label} picture />;
  if (/^\/tv\/[^/]+\/season\//.test(path)) return <EpisodesSkeleton label={label} />;
  if (/^\/person\//.test(path)) return <DetailsSkeleton label={label} />;
  return (
    <div className="page-x page-width py-12">
      <Skeleton className="mb-10 h-12 w-72 max-w-full" />
      {path === "/calendar" ? <CalendarSkeleton label={label} /> : <GridSkeleton label={label} />}
    </div>
  );
}
