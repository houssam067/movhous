import { NextResponse, type NextRequest } from "next/server";
import { isMood } from "@/shared/config/moods";
import { defaultLocale, isLocale } from "@/shared/i18n/config";
import { apiError } from "@/backend/api";
import { intParam } from "@/shared/lib/filters";
import { pickTitle } from "@/backend/tmdb/pick";

/** GET /api/pick?type=movie&mood=romantic&genre=35&rating=7&runtime=120&exclude=1,2&lang=en */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const lang = params.get("lang") ?? undefined;
  const mood = params.get("mood");
  try {
    const outcome = await pickTitle({
      lang: isLocale(lang) ? lang : defaultLocale,
      type: params.get("type") === "tv" ? "tv" : "movie",
      mood: isMood(mood) ? mood : null,
      genre: intParam(params.get("genre"), 1, 99_999),
      minRating: intParam(params.get("rating"), 1, 10),
      maxRuntime: intParam(params.get("runtime"), 1, 600),
      exclude: (params.get("exclude") ?? "").split(",").slice(0, 200).map(Number).filter((n) => Number.isInteger(n) && n > 0),
    });
    return NextResponse.json(outcome, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
