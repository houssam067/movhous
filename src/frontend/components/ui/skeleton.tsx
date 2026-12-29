/** One grey block. Put a group of them inside `beam`, which passes a single light over all of them. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`rounded-poster bg-raise ${className}`} />;
}

/** A poster still behind its curtain. */
export function PosterSkeleton() {
  return <div className="curtain aspect-2/3 rounded-poster" />;
}

export const railItem = "w-[38vw] max-w-44 shrink-0 snap-start sm:w-46 sm:max-w-none lg:w-56 2xl:w-62";
/** A row of wide pictures. */
export const wideItem = "w-[72vw] max-w-80 shrink-0 snap-start sm:w-80 sm:max-w-none lg:w-90";
export const posterGrid = "card-grid grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] lg:grid-cols-[repeat(auto-fill,minmax(13.5rem,1fr))] lg:gap-x-6";

/** The width of a place in a Top 10. The tenth has two digits. */
export const rankedItem = (i: number) => (i === 9 ? "w-[62vw] max-w-72 sm:w-76 sm:max-w-none lg:w-90" : "w-[52vw] max-w-60 sm:w-62 sm:max-w-none lg:w-74");
export const rankedPoster = "ms-auto w-[32vw] max-w-36 sm:w-40 sm:max-w-none lg:w-49";

export function RailSkeleton({ label, ranked, wide }: { label: string; ranked?: boolean; wide?: boolean }) {
  return (
    <div className="beam page-x page-width" role="status">
      <span className="sr-only">{label}</span>
      <Skeleton className={ranked ? "mb-3 h-7 w-56" : "mb-5 h-7 w-56"} />
      {ranked && <Skeleton className="mb-5 h-11 w-full max-w-xl" />}
      <div className="flex gap-2.5 overflow-hidden lg:gap-3">
        {Array.from({ length: 9 }, (_, i) => <div key={i} className={ranked ? `shrink-0 ${rankedItem(i)}` : wide ? wideItem : railItem}>{ranked ? <div className={rankedPoster}><PosterSkeleton /></div> : wide ? <Skeleton className="aspect-video" /> : <PosterSkeleton />}</div>)}
      </div>
    </div>
  );
}

export function GridSkeleton({ label }: { label: string }) {
  return (
    <div className={`beam ${posterGrid}`} role="status">
      <span className="sr-only">{label}</span>
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i}><PosterSkeleton /><Skeleton className="mt-3 h-4 w-4/5" /><Skeleton className="mt-2 h-3.5 w-1/2" /></div>
      ))}
    </div>
  );
}

/** Where a large picture will be: a little light that fades into the page, so the picture does not arrive out of nothing. */
export const pictureSkeleton = "lights-down bg-linear-to-t from-ink to-card";

/** A page that opens with one title across its full width, followed by its own heading and lists. */
export function BannerPageSkeleton({ label }: { label: string }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div className={`picture-edge beam -mt-(--header) flex min-h-[min(34rem,72svh)] flex-col justify-end md:min-h-[max(28rem,66svh)] short:min-h-svh ${pictureSkeleton}`}>
        <div className="page-x page-width w-full pb-10">
          <Skeleton className="h-10 w-4/5 max-w-xl sm:h-12" />
          <Skeleton className="mt-5 h-5 w-32" />
          <Skeleton className="mt-4 h-18 w-full max-w-[58ch]" />
          <div className="mt-6 flex gap-3"><Skeleton className="h-11 w-40" /><Skeleton className="h-11 w-28" /></div>
        </div>
      </div>
      <div className="page-x page-width pt-6">
        <Skeleton className="mb-10 h-12 w-72 max-w-full" />
        <div className={`beam ${posterGrid}`}>{Array.from({ length: 6 }, (_, i) => <PosterSkeleton key={i} />)}</div>
      </div>
    </div>
  );
}

/** The page of a film, a series or a person: a portrait beside a name, then text. */
export function DetailsSkeleton({ label, picture }: { label: string; picture?: boolean }) {
  return (
    <div role="status" className={`beam ${picture ? "-mt-(--header)" : ""}`}>
      <span className="sr-only">{label}</span>
      {picture && <div className={`absolute inset-x-0 top-0 h-[min(52rem,88vh)] max-md:h-[min(40rem,68svh)] ${pictureSkeleton}`} />}
      <div className={`page-x page-width relative grid gap-8 md:grid-cols-[minmax(12rem,19rem)_1fr] md:gap-12 short:grid-cols-[9rem_1fr] short:gap-8 ${picture ? "pt-[36svh] md:pt-56 short:pt-24" : "pt-10"}`}>
        <div className={picture ? "max-md:hidden" : "w-44 md:w-full short:w-full"}><PosterSkeleton /></div>
        <div className={picture ? "self-end" : ""}>
          <Skeleton className="h-10 w-4/5 max-w-2xl lg:h-16" />
          <Skeleton className="mt-5 h-5 w-3/5 max-w-sm" />
          {picture
            ? <div className="mt-8 flex gap-3"><Skeleton className="h-13 w-48" /><Skeleton className="h-13 w-28" /></div>
            : <Skeleton className="mt-9 h-36 w-full max-w-[70ch]" />}
        </div>
      </div>
      {picture && <div className="page-x page-width relative mt-14"><Skeleton className="h-7 w-40" /><Skeleton className="mt-4 h-24 w-full max-w-[70ch]" /></div>}
    </div>
  );
}

/** A season: its name over the series' picture, then its episodes in two columns. */
export function EpisodesSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="beam -mt-(--header)">
      <span className="sr-only">{label}</span>
      <div className={`absolute inset-x-0 top-0 h-[34rem] ${pictureSkeleton}`} />
      <div className="page-x page-width relative pt-46">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="mt-7 h-13 w-full max-w-md" />
        <div className="mt-10 grid gap-x-12 xl:grid-cols-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="grid content-start gap-x-6 gap-y-4 border-t border-line py-7 sm:grid-cols-[minmax(12rem,16rem)_1fr]">
              <Skeleton className="aspect-video" />
              <div><Skeleton className="h-5 w-3/5" /><Skeleton className="mt-3 h-4 w-2/5" /><Skeleton className="mt-4 h-16 w-full" /></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Seven columns side by side, or the days under each other. */
export const calendarGrid = "grid gap-x-5 gap-y-12 lg:grid-cols-7 2xl:gap-x-7";
export const calendarPosters = "grid grid-cols-2 gap-x-4 gap-y-6 min-[22rem]:grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-1";

/** A week of the premiere calendar. */
export function CalendarSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="beam">
      <span className="sr-only">{label}</span>
      <Skeleton className="mb-8 h-11 w-52" />
      <div className={calendarGrid}>
        {Array.from({ length: 7 }, (_, day) => (
          <div key={day}>
            <Skeleton className="mb-4 h-11" />
            <div className={calendarPosters}>{Array.from({ length: 6 }, (_, i) => <div key={i}><PosterSkeleton /><Skeleton className="mt-3 h-4 w-4/5" /></div>)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
