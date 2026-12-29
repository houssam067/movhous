import type { Locale } from "@/shared/i18n/config";

/** The lettering of a film or series as its makers drew it. */
export interface TitleLogo {
  path: string;
  /** Of the original file. */
  width: number;
  height: number;
}

export interface RawLogo {
  file_path?: string | null;
  iso_639_1?: string | null;
  width?: number;
  height?: number;
  vote_average?: number;
  vote_count?: number;
}

/** The visitor's language first, then English, then logos without a language. The best voted comes first in each. */
export function rankLogos(raw: RawLogo[] | undefined, lang: Locale): TitleLogo[] {
  const place = (language: string | null | undefined) => [lang, "en", null].indexOf(language || null);
  return (raw ?? [])
    .filter((l) => l.file_path && /\.(png|svg)$/i.test(l.file_path) && l.width! > 0 && l.height! > 0 && place(l.iso_639_1) >= 0)
    .sort((a, b) => place(a.iso_639_1) - place(b.iso_639_1) || (b.vote_average ?? 0) - (a.vote_average ?? 0) || (b.vote_count ?? 0) - (a.vote_count ?? 0))
    .map((l) => ({ path: l.file_path!, width: l.width!, height: l.height! }));
}

const linear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const luminance = (r: number, g: number, b: number) => 0.2126 * linear(r / 255) + 0.7152 * linear(g / 255) + 0.0722 * linear(b / 255);

/** What the shading behind the words leaves of the photo, where it is thinnest. */
const LEFT_OF_PHOTO = 0.3;
const GROUND = 8;

/** How bright the photo is behind the logo, from RGB pixels of that part. */
export function groundOf(pixels: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < pixels.length; i++) sum += pixels[i];
  const mean = pixels.length ? sum / pixels.length : 0;
  const shaded = mean * LEFT_OF_PHOTO + GROUND * (1 - LEFT_OF_PHOTO);
  return luminance(shaded, shaded, shaded);
}

/** WCAG asks this much of large lettering. */
const CONTRAST = 3;
/** Outlines and shadows may be dark, as long as most of the lettering is not. */
const READABLE_SHARE = 0.6;

/** Whether the logo, given as RGBA pixels, can be read on a ground of this luminance. */
export function isReadable(pixels: ArrayLike<number>, ground: number): boolean {
  let ink = 0;
  let clear = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3] / 255;
    if (alpha < 0.1) continue;
    ink += alpha;
    if ((luminance(pixels[i], pixels[i + 1], pixels[i + 2]) + 0.05) / (ground + 0.05) >= CONTRAST) clear += alpha;
  }
  return ink > 0 && clear / ink >= READABLE_SHARE;
}
