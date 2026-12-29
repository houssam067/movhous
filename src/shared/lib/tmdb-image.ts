export type ImageKind = "poster" | "backdrop" | "profile" | "still" | "logo" | "title";

const IMAGE_BASE = "https://image.tmdb.org/t/p";

/** Sizes TMDB supports for each kind of image, smallest first. */
const SIZES: Record<ImageKind, [width: number, name: string][]> = {
  poster: [[92, "w92"], [185, "w185"], [342, "w342"], [500, "w500"], [780, "w780"]],
  backdrop: [[300, "w300"], [780, "w780"], [1280, "w1280"], [1920, "original"]],
  // h632 is a height; TMDB profiles are 2:3, so it is about 421px wide.
  profile: [[45, "w45"], [185, "w185"], [421, "h632"]],
  still: [[92, "w92"], [185, "w185"], [300, "w300"], [500, "w500"], [780, "w780"]],
  /** The lettering of a film. TMDB has nothing between 500 pixels and the original. */
  title: [[185, "w185"], [300, "w300"], [500, "w500"], [Infinity, "original"]],
  logo: [[45, "w45"], [92, "w92"], [154, "w154"]],
};

/** Builds "poster:/abc.jpg", which the loader turns into a real URL. */
export const imageSrc = (kind: ImageKind, path: string) => `${kind}:${path}`;

export function tmdbImageUrl(src: string, width: number, base = IMAGE_BASE): string {
  const [kind, path] = src.split(":") as [ImageKind, string | undefined];
  const sizes = SIZES[kind];
  // Anything that is not a TMDB image is a local file and is served as it is.
  if (!sizes || !path) return src;
  const size = sizes.find(([w]) => w >= width) ?? sizes[sizes.length - 1];
  return `${base}/${size[1]}${path}`;
}
