import type { FilmographyEntry, MediaType, Paged, PersonCredit, PersonSummary, TitleSummary, TitleVideo, VideoKind } from "@/shared/types/title";
import type { RawCredit, RawPage, RawPerson, RawTitle, RawVideo } from "./raw";

/** TMDB rejects pages above 500. */
export const MAX_PAGE = 500;

export function yearOf(date: string | null | undefined): number | null {
  const year = date ? Number(date.slice(0, 4)) : NaN;
  return Number.isInteger(year) && year > 0 ? year : null;
}

export function ratingOf(average?: number, votes?: number): number | null {
  return average && votes ? Math.round(average * 10) / 10 : null;
}

export function toTitle(raw: RawTitle, fallbackType?: MediaType): TitleSummary | null {
  const type = raw.media_type === "movie" || raw.media_type === "tv" ? raw.media_type : fallbackType;
  const title = raw.title || raw.name || raw.original_title || raw.original_name;
  if (!type || !title || raw.adult) return null;
  const date = (type === "movie" ? raw.release_date : raw.first_air_date) || null;
  return {
    type,
    id: raw.id,
    title,
    originalTitle: raw.original_title || raw.original_name || title,
    date,
    year: yearOf(date),
    overview: raw.overview?.trim() ?? "",
    poster: raw.poster_path ?? null,
    backdrop: raw.backdrop_path ?? null,
    rating: ratingOf(raw.vote_average, raw.vote_count),
    votes: raw.vote_count ?? 0,
    popularity: raw.popularity ?? 0,
    genreIds: raw.genre_ids ?? [],
    originalLanguage: raw.original_language ?? "",
  };
}

export function toTitles(raw: RawTitle[] | undefined, type?: MediaType): TitleSummary[] {
  const seen = new Set<string>();
  return (raw ?? []).flatMap((item) => {
    const title = toTitle(item, type);
    if (!title || seen.has(`${title.type}-${title.id}`)) return [];
    seen.add(`${title.type}-${title.id}`);
    return [title];
  });
}

export function toPaged<R, T>(raw: RawPage<R>, map: (results: R[]) => T[]): Paged<T> {
  return {
    page: raw.page,
    totalPages: Math.min(raw.total_pages, MAX_PAGE),
    totalResults: raw.total_results,
    results: map(raw.results ?? []),
  };
}

export function toPerson(raw: RawPerson): PersonSummary {
  return {
    type: "person",
    id: raw.id,
    name: raw.name,
    profile: raw.profile_path ?? null,
    department: raw.known_for_department ?? "",
    knownFor: (raw.known_for ?? []).flatMap((t) => t.title ?? t.name ?? []).slice(0, 3),
  };
}

const KINDS: VideoKind[] = ["Trailer", "Teaser", "Clip", "Featurette"];

export function toVideos(raw: RawVideo[] | undefined): TitleVideo[] {
  return (raw ?? [])
    // The player only embeds YouTube, and a key goes into a URL, so its shape is checked.
    .filter((v) => v.site === "YouTube" && /^[\w-]{6,20}$/.test(v.key))
    .map((v) => ({
      key: v.key,
      name: v.name,
      kind: KINDS.find((k) => k === v.type) ?? "Other",
      official: v.official ?? false,
      language: v.iso_639_1 ?? "",
      publishedAt: v.published_at ?? null,
      hd: (v.size ?? 0) >= 720,
    }));
}

export function toCast(raw: RawCredit[] | undefined, limit = 18): PersonCredit[] {
  return [...(raw ?? [])]
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .slice(0, limit)
    .map((c) => ({
      id: c.id,
      name: c.name,
      role: c.character || c.roles?.map((r) => r.character).filter(Boolean).slice(0, 2).join(", ") || "",
      profile: c.profile_path ?? null,
    }));
}

/** Jobs worth crediting, in billing order. */
const KEY_JOBS = ["Director", "Screenplay", "Writer", "Story", "Novel", "Producer", "Executive Producer", "Director of Photography", "Original Music Composer", "Editor"];

export function toCrew(raw: RawCredit[] | undefined, limit = 14): PersonCredit[] {
  const people = new Map<number, { credit: PersonCredit; rank: number; jobs: string[] }>();
  for (const c of raw ?? []) {
    const jobs = c.job ? [c.job] : (c.jobs ?? []).flatMap((j) => j.job ?? []);
    for (const job of jobs) {
      const rank = KEY_JOBS.indexOf(job);
      if (rank < 0) continue;
      const known = people.get(c.id);
      if (known) {
        if (!known.jobs.includes(job)) known.jobs.push(job);
        known.rank = Math.min(known.rank, rank);
      } else {
        people.set(c.id, { credit: { id: c.id, name: c.name, role: "", profile: c.profile_path ?? null }, rank, jobs: [job] });
      }
    }
  }
  return [...people.values()]
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(({ credit, jobs }) => ({ ...credit, role: jobs.join(", ") }));
}

/** Merges several roles in one title into one entry and sorts newest first, with undated titles leading. */
export function toFilmography(raw: (RawTitle & { character?: string; job?: string })[]): FilmographyEntry[] {
  const entries = new Map<string, FilmographyEntry>();
  for (const item of raw) {
    const title = toTitle(item);
    if (!title) continue;
    const key = `${title.type}-${title.id}`;
    const role = item.character || item.job || "";
    const known = entries.get(key);
    if (!known) entries.set(key, { ...title, role });
    else if (role && !known.role.split(", ").includes(role)) known.role = known.role ? `${known.role}, ${role}` : role;
  }
  return [...entries.values()].sort((a, b) => (b.date ?? "9999").localeCompare(a.date ?? "9999"));
}

/** Guest spots on talk shows and award nights collect many votes but are not what someone is known for. */
const AS_SELF = /\b(self|himself|herself|themselves|lui-même|elle-même)\b/i;

/** TMDB has no "best known" flag, so the number of votes stands in for how widely a title was seen. */
export const bestKnown = (credits: FilmographyEntry[], limit = 12): FilmographyEntry[] =>
  credits
    .filter((c) => c.votes > 0 && c.poster && !AS_SELF.test(c.role))
    .sort((a, b) => b.votes - a.votes)
    .slice(0, limit);
