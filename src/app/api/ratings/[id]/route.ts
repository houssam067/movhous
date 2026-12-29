import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale } from "@/shared/i18n/config";
import { apiError } from "@/backend/api";
import { parseId } from "@/shared/lib/paths";
import { getRatings } from "@/backend/tmdb/ratings";

/** The ratings of all episodes of a series, for "Show all seasons" and a second try: GET /api/ratings/1399?lang=en */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/ratings/[id]">) {
  const id = parseId((await params).id);
  const lang = request.nextUrl.searchParams.get("lang") ?? undefined;
  if (!id) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  try {
    const found = await getRatings(id, isLocale(lang) ? lang : defaultLocale);
    if (!found) return NextResponse.json({ error: "not-found" }, { status: 404 });
    return NextResponse.json(found, { headers: { "Cache-Control": "public, max-age=3600" } });
  } catch (error) {
    return apiError(error);
  }
}
