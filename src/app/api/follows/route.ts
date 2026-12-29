import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale } from "@/shared/i18n/config";
import { apiError } from "@/backend/api";
import { dayOf, parseAsked } from "@/shared/lib/follows";
import { getShowNews } from "@/backend/tmdb/news";

/** New episodes of the series a browser follows: GET /api/follows?shows=1399.2026-12-01&lang=en. Nothing is kept. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const asked = parseAsked(params.get("shows"));
  const lang = params.get("lang") ?? undefined;
  const today = dayOf(Date.now());
  const answers = await Promise.allSettled(asked.map(({ id, since }) => getShowNews(id, since, isLocale(lang) ? lang : defaultLocale, today)));
  const failed = answers.find((a) => a.status === "rejected");
  if (failed && answers.every((a) => a.status === "rejected")) return apiError(failed.reason);
  // A series that could not be looked up is left out, and the browser says so.
  return NextResponse.json({ today, shows: answers.flatMap((a) => (a.status === "fulfilled" ? [a.value] : [])) }, { headers: { "Cache-Control": "private, max-age=600" } });
}
