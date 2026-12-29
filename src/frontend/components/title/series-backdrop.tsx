import { TmdbImage } from "@/frontend/components/ui/tmdb-image";

/** The series' own picture behind the pages of its seasons and episodes, as on its page, but quieter. */
export function SeriesBackdrop({ path }: { path: string | null }) {
  if (!path) return null;
  return (
    <div aria-hidden="true" className="absolute left-1/2 -top-(--header) -z-10 h-[34rem] w-screen -translate-x-1/2 overflow-hidden in-data-[theme=light]:opacity-40">
      <TmdbImage kind="backdrop" path={path} alt="" sizes="100vw" className="object-[50%_20%]" fallback={null} />
      <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/75 to-ink/55" />
      <div className="absolute inset-0 bg-linear-to-r rtl:bg-linear-to-l from-ink/85 to-transparent" />
    </div>
  );
}
