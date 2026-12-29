import "server-only";
import type { Metadata } from "next";
import type { Locale } from "@/shared/i18n/config";
import { getTitle } from "@/backend/tmdb/details";
import type { MediaType, TitleDetails } from "@/shared/types/title";
import { pageMetadata } from "@/shared/lib/metadata";
import { parseId } from "@/shared/lib/paths";
import { imageSrc } from "@/shared/lib/tmdb-image";

/** Metadata for a page about one title. If TMDB fails, the page shows the error and this stays neutral. */
export async function titleMetadata(
  type: MediaType,
  param: string,
  lang: Locale,
  describe: (title: TitleDetails) => { path: string; heading?: string; index?: boolean },
): Promise<Metadata> {
  const id = parseId(param);
  const title = id ? await getTitle(type, id, lang).catch(() => null) : null;
  if (!title) return { robots: { index: false } };
  const { path, heading, index } = describe(title);
  return pageMetadata({
    lang,
    path: path.replace(`/${lang}`, ""),
    title: heading ?? (title.year ? `${title.title} (${title.year})` : title.title),
    description: title.overview,
    image: title.backdrop ? imageSrc("backdrop", title.backdrop) : title.poster ? imageSrc("poster", title.poster) : null,
    index,
  });
}
