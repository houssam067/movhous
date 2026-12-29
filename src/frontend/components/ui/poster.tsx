import { TmdbImage } from "./tmdb-image";

/** A 2:3 poster. Without artwork it becomes a closed curtain carrying the title. */
export function Poster({ path, title, sizes, preload, alt = "" }: { path: string | null; title: string; sizes: string; preload?: boolean; alt?: string }) {
  return (
    <div className="framed relative aspect-2/3 overflow-hidden rounded-poster bg-raise">
      <TmdbImage
        kind="poster"
        path={path}
        alt={alt}
        sizes={sizes}
        preload={preload}
        fallback={
          <div className="lights-down curtain absolute inset-0 flex items-center p-3" data-testid="poster-fallback">
            <span aria-hidden="true" className="type-title line-clamp-5 w-full bg-ink/85 px-2 text-snow py-3 text-center text-base">
              {title}
            </span>
          </div>
        }
      />
    </div>
  );
}
