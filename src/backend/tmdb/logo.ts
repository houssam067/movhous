import "server-only";
import { cache } from "react";
import { groundOf, isReadable, type TitleLogo } from "@/shared/lib/logo";
import { imageSrc, tmdbImageUrl } from "@/shared/lib/tmdb-image";
import { TTL } from "./client";

const TIMEOUT_MS = 3_000;
/** Films with many logos have the good ones in front. */
const MAX_TRIED = 6;

async function read(src: string): Promise<Buffer> {
  const response = await fetch(tmdbImageUrl(src, 185, process.env.TMDB_IMAGE_BASE_URL), { next: { revalidate: TTL.week }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`picture ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

/** Where the logo stands on the photo, on a grid of 64 by 36. */
const PLACES = {
  corner: { left: 0, top: 12, width: 28, height: 16 },
  /** On a title's page, to the right of its poster. */
  beside: { left: 16, top: 6, width: 28, height: 16 },
};

/** The first logo that can be read on the photo behind it. Without one, the title is set in our own type. */
export const getReadableLogo = cache(async (logos: TitleLogo[], backdrop: string | null, place: keyof typeof PLACES = "corner"): Promise<TitleLogo | null> => {
  if (!logos.length) return null;
  try {
    const { default: sharp } = await import("sharp");
    const ground = backdrop
      ? groundOf(await sharp(await read(imageSrc("backdrop", backdrop))).resize(64, 36, { fit: "fill" }).toColourspace("srgb").removeAlpha().extract(PLACES[place]).raw().toBuffer())
      : groundOf([]);
    const tried = logos.slice(0, MAX_TRIED);
    const readable = await Promise.all(
      tried.map(async (logo) => {
        const picture = sharp(await read(imageSrc("title", logo.path))).resize({ width: 160 }).toColourspace("srgb").ensureAlpha();
        return isReadable(await picture.raw().toBuffer(), ground);
      }).map((answer) => answer.catch(() => false)),
    );
    return tried[readable.indexOf(true)] ?? null;
  } catch (error) {
    console.warn(`[logo] ${error instanceof Error ? error.message : "failed"}`);
    return null;
  }
});
