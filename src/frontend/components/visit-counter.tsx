"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

/** What stands after "?" can be a search, and what stands after "#" can be the token of a password reset link. */
const pathOnly = (event: BeforeSendEvent) => ({ ...event, url: event.url.split(/[?#]/)[0] });

/** Counts visits with Vercel Web Analytics. Only the path of a page is sent. */
export function VisitCounter() {
  return <Analytics beforeSend={pathOnly} />;
}
