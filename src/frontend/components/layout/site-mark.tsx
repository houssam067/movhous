"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { markSitePage } from "@/frontend/lib/theater-exit";

/** Notes that a page of the site was open, for the theater's way out. */
export function SiteMark() {
  const pathname = usePathname();
  useEffect(markSitePage, [pathname]);
  return null;
}
