import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale } from "@/shared/i18n/config";
import { apiError } from "@/backend/api";
import { parseId, parseSeason } from "@/shared/lib/paths";
import { getSeason } from "@/backend/tmdb/details";

/** The episodes of one season, for the season menu of a series: GET /api/season/1399/2?lang=en */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/season/[id]/[number]">) {
  const { id: param, number } = await params;
  const id = parseId(param);
  const season = parseSeason(number);
  const lang = request.nextUrl.searchParams.get("lang") ?? undefined;
  if (!id || season === null) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  try {
    const found = await getSeason(id, season, isLocale(lang) ? lang : defaultLocale);
    if (!found) return NextResponse.json({ error: "not-found" }, { status: 404 });
    return NextResponse.json({ episodes: found.episodes }, { headers: { "Cache-Control": "public, max-age=3600" } });
  } catch (error) {
    return apiError(error);
  }
}
