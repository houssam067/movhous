import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale } from "@/shared/i18n/config";
import { apiError } from "@/backend/api";
import { parseId } from "@/shared/lib/paths";
import { parseEpisode } from "@/shared/lib/playback";
import { getTitle } from "@/backend/tmdb/details";
import { getTheaterEpisode } from "@/backend/tmdb/theater";

/** What the theater shows for another episode of the same series: GET /api/theater/1399/2/5?lang=en */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/theater/[id]/[season]/[episode]">) {
  const { id: param, season, episode } = await params;
  const id = parseId(param);
  const at = parseEpisode([season, episode]);
  const asked = request.nextUrl.searchParams.get("lang") ?? undefined;
  const lang = isLocale(asked) ? asked : defaultLocale;
  if (!id || !at) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  try {
    const series = await getTitle("tv", id, lang);
    const found = series && (await getTheaterEpisode(series, at, lang));
    if (!found) return NextResponse.json({ error: "not-found" }, { status: 404 });
    return NextResponse.json(found, { headers: { "Cache-Control": "public, max-age=3600" } });
  } catch (error) {
    return apiError(error);
  }
}
