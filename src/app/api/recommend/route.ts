import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale } from "@/shared/i18n/config";
import { apiError } from "@/backend/api";
import { toCard } from "@/shared/lib/card";
import { mergeRecommendations, parseSeeds, seedKey, seedOf } from "@/shared/lib/recommend";
import { getTitle } from "@/backend/tmdb/details";

/** More than are shown, since the browser leaves out what is in its lists. */
const MOST = 60;

/** Titles close to the ones a browser remembers: GET /api/recommend?seeds=movie-603,tv-1399&lang=en. Nothing is kept. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const seeds = parseSeeds(params.get("seeds"));
  const lang = params.get("lang") ?? undefined;
  if (!seeds.length) return NextResponse.json({ results: [] });
  const answers = await Promise.allSettled(seeds.map((s) => getTitle(s.type, s.id, isLocale(lang) ? lang : defaultLocale)));
  const failed = answers.find((a) => a.status === "rejected");
  if (failed && answers.every((a) => a.status === "rejected")) return apiError(failed.reason);
  const lists = answers.map((a) => (a.status === "fulfilled" && a.value ? (a.value.recommended.length ? a.value.recommended : a.value.similar) : []));
  // Personal to one visitor, so no shared cache may keep it.
  return NextResponse.json({ results: mergeRecommendations(lists, seeds, MOST).map((title) => ({ ...toCard(title), from: seedKey(seedOf(title, lists, seeds)!) })) }, { headers: { "Cache-Control": "private, max-age=600" } });
}
