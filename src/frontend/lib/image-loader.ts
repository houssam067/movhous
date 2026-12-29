"use client";

import { tmdbImageUrl } from "@/shared/lib/tmdb-image";

/** next/image loader: maps the requested width to the closest size TMDB serves. */
export default function imageLoader({ src, width }: { src: string; width: number }): string {
  return tmdbImageUrl(src, width);
}
