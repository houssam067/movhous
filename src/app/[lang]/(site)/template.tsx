import { ViewTransition } from "react";

/** Next.js mounts a new template for every page, so the old one leaves and the new one arrives. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <ViewTransition enter="page" exit="page" default="none">{children}</ViewTransition>;
}
