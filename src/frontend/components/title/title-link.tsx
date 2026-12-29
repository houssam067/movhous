"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

/**
 * A link to the details of a title. They open in a window, so the page underneath must keep its place: the window
 * grows out of the poster that was pressed. From the theater the same address opens a full page, which starts at the top.
 */
export function TitleLink(props: ComponentProps<typeof Link>) {
  const opensPage = usePathname().split("/")[2] === "theater";
  return <Link {...props} scroll={opensPage} />;
}
