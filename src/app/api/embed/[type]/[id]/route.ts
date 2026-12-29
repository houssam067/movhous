import { NextResponse, type NextRequest } from "next/server";
import type { Embed } from "@/shared/config/films";
import { embedExists } from "@/shared/lib/embeds";
import { isMediaType, parseId } from "@/shared/lib/paths";
import { findPlayable, parseEpisode } from "@/shared/lib/playback";

/** Whether the outside player still has the title: GET /api/embed/movie/45745, or /api/embed/tv/1?episode=1/2 */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/embed/[type]/[id]">) {
  const { type, id: param } = await params;
  const id = parseId(param);
  if (!isMediaType(type) || !id) return NextResponse.json({ error: "bad-request" }, { status: 400 });

  const episodeRef = parseEpisode(request.nextUrl.searchParams.get("episode")?.split("/"));
  const imdbParam = request.nextUrl.searchParams.get("imdb")?.trim();
  const imdbId = imdbParam && /^tt\d+$/i.test(imdbParam) ? imdbParam.toLowerCase() : null;

  const embed: Embed =
    findPlayable(type, id, episodeRef, imdbId)?.embed ?? {
      provider: "vaplayer",
      id: String(id),
      ...(imdbId ? { imdbId } : {}),
      mediaType: type,
      ...(type === "tv" ? { season: episodeRef?.season ?? 1, episode: episodeRef?.episode ?? 1 } : {}),
    };

  const available = await embedExists(embed, { type, episode: episodeRef });
  return NextResponse.json({ available }, { headers: { "Cache-Control": "public, max-age=600" } });
}
