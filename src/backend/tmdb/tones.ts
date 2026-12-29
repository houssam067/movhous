import "server-only";
import { cache } from "react";
import { imageSrc, tmdbImageUrl } from "@/shared/lib/tmdb-image";
import { tonesOf, type Tone } from "@/shared/lib/tone";
import { TTL } from "./client";

const TIMEOUT_MS = 3_000;

/**
 * The colours of a title: of its poster, and of its wide picture, which often shows what the poster only hints at.
 * The smallest sizes are enough. Without a picture, or when one cannot be read, there is no colour and no error.
 */
export const getTones = cache(async (poster: string | null, backdrop: string | null): Promise<Tone[]> => {
  const sources = [poster && imageSrc("poster", poster), backdrop && imageSrc("backdrop", backdrop)].filter((src): src is string => Boolean(src));
  if (!sources.length) return [];
  try {
    // Next.js brings sharp along for its own pictures. A system without it shows the pages without the light.
    const { default: sharp } = await import("sharp");
    const pictures = await Promise.all(
      sources.map(async (src) => {
        const response = await fetch(tmdbImageUrl(src, 92), { next: { revalidate: TTL.week }, signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (!response.ok) return null;
        return sharp(Buffer.from(await response.arrayBuffer())).resize(32, 48, { fit: "fill" }).toColourspace("srgb").removeAlpha().raw().toBuffer();
      }).map((picture) => picture.catch(() => null)),
    );
    return tonesOf(pictures.filter((p) => p !== null && p.length === 32 * 48 * 3) as Buffer[]);
  } catch (error) {
    console.warn(`[tones] ${error instanceof Error ? error.message : "failed"}`);
    return [];
  }
});
