import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale } from "@/shared/i18n/config";
import { apiError } from "@/backend/api";
import { cleanQuery, search, SEARCH_TYPES } from "@/backend/tmdb/search";

/** Suggestions stay light while someone types: at most this many requests to TMDB for each. */
const SUGGEST_DEPTH = 2;

/** Live search suggestions: GET /api/suggest?q=...&lang=en&type=movie */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const query = cleanQuery(params.get("q"));
  const lang = params.get("lang") ?? undefined;
  const type = SEARCH_TYPES.find((value) => value === params.get("type")) ?? "all";
  if (query.length < 2) return NextResponse.json({ results: [] });
  try {
    const { results } = await search(isLocale(lang) ? lang : defaultLocale, query, type, { depth: SUGGEST_DEPTH });
    return NextResponse.json({ results: results.slice(0, 7) }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=600" } });
  } catch (error) {
    return apiError(error);
  }
}
