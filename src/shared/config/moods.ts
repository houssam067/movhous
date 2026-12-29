import type { MediaType } from "@/shared/types/title";
import { MOVIE_GENRE as M, TV_GENRE as T } from "./genres";

/**
 * How moods work
 * --------------
 * TMDB has no "mood" field, so each mood is a fixed, documented set of /discover filters:
 *
 *  - `genres`         a title needs AT LEAST ONE of these (TMDB "|" syntax)
 *  - `withoutGenres`  a title with ANY of these is left out
 *  - `keywords`       a title needs AT LEAST ONE of these TMDB keywords. They sharpen moods that
 *                     a genre cannot describe ("time loop", "heist"). They are written as names
 *                     and turned into ids with /search/keyword, and only exact names count.
 *  - `minRating`, `minVotes`      keep out weak titles and scores based on a handful of votes
 *  - `minRuntime`, `maxRuntime`   used where length is part of the mood (minutes)
 *
 * Movies and series have separate recipes because TMDB gives them different genres:
 * series have no Horror, Romance or Thriller genre, so those moods rely on keywords instead.
 * The mood page shows the visitor the exact filters that were applied.
 */
export interface MoodRecipe {
  genres: number[];
  withoutGenres?: number[];
  keywords?: string[];
  minRating: number;
  minVotes: number;
  minRuntime?: number;
  maxRuntime?: number;
}

export const MOOD_IDS = [
  "mind-bending", "feel-good", "edge-of-your-seat", "dark-mysterious", "epic-adventure", "romantic",
  "emotional", "futuristic", "comedy-night", "horror-night", "family-night",
] as const;
export type MoodId = (typeof MOOD_IDS)[number];

export const isMood = (value: string | undefined | null): value is MoodId => MOOD_IDS.includes(value as MoodId);

/** Talk shows, news, reality and soaps dominate TV popularity and suit none of the moods. */
const NOT_FICTION = [T.news, T.reality, T.talk, T.soap];

export const MOODS: Record<MoodId, Record<MediaType, MoodRecipe>> = {
  "mind-bending": {
    // Reality itself is in doubt: the genres are broad, the keywords do the work.
    movie: {
      genres: [M.scienceFiction, M.mystery, M.thriller],
      withoutGenres: [M.family],
      keywords: ["time travel", "time loop", "parallel universe", "alternative reality", "simulated reality", "dream", "amnesia", "memory loss", "hallucination", "surrealism"],
      minRating: 6.5, minVotes: 300,
    },
    tv: {
      genres: [T.sciFiFantasy, T.mystery],
      withoutGenres: [T.kids, ...NOT_FICTION],
      keywords: ["time travel", "time loop", "parallel universe", "alternative reality", "simulated reality", "amnesia", "memory loss", "surrealism"],
      minRating: 7, minVotes: 100,
    },
  },
  "feel-good": {
    movie: {
      genres: [M.comedy, M.family, M.music, M.romance],
      withoutGenres: [M.horror, M.thriller, M.crime, M.war],
      keywords: ["friendship", "feel good", "heartwarming", "coming of age", "second chance", "road trip", "dance", "found family"],
      minRating: 6.8, minVotes: 300,
    },
    tv: {
      genres: [T.comedy, T.family],
      withoutGenres: [T.crime, T.mystery, T.kids, ...NOT_FICTION],
      keywords: ["friendship", "feel good", "heartwarming", "family", "small town", "found family"],
      minRating: 7.2, minVotes: 80,
    },
  },
  "edge-of-your-seat": {
    movie: {
      genres: [M.thriller, M.action],
      withoutGenres: [M.comedy, M.family, M.animation],
      keywords: ["survival", "hostage", "heist", "manhunt", "conspiracy", "on the run", "assassin", "race against time"],
      minRating: 6.8, minVotes: 500,
    },
    tv: {
      genres: [T.actionAdventure, T.crime],
      withoutGenres: [T.comedy, T.family, T.kids, T.animation, ...NOT_FICTION],
      keywords: ["survival", "hostage", "heist", "manhunt", "conspiracy", "on the run", "assassin", "espionage", "terrorism"],
      minRating: 7.2, minVotes: 100,
    },
  },
  "dark-mysterious": {
    movie: {
      genres: [M.mystery, M.crime],
      withoutGenres: [M.comedy, M.family, M.animation],
      keywords: ["neo-noir", "film noir", "detective", "serial killer", "murder investigation", "missing person", "secret", "cult"],
      minRating: 6.6, minVotes: 300,
    },
    tv: {
      genres: [T.mystery, T.crime],
      withoutGenres: [T.comedy, T.family, T.kids, T.animation, ...NOT_FICTION],
      keywords: ["neo-noir", "detective", "serial killer", "murder investigation", "missing person", "small town", "cult"],
      minRating: 7.2, minVotes: 100,
    },
  },
  "epic-adventure": {
    // Genres describe this one well. A long runtime separates epics from light adventures.
    movie: { genres: [M.adventure, M.fantasy], withoutGenres: [M.horror], minRating: 7, minVotes: 1500, minRuntime: 115 },
    tv: { genres: [T.actionAdventure], withoutGenres: [T.kids, T.comedy, T.crime, ...NOT_FICTION], minRating: 7.5, minVotes: 300 },
  },
  romantic: {
    movie: { genres: [M.romance], withoutGenres: [M.horror, M.thriller, M.crime, M.war], minRating: 6.6, minVotes: 400 },
    tv: {
      genres: [T.drama, T.comedy],
      withoutGenres: [T.crime, T.kids, ...NOT_FICTION],
      keywords: ["romance", "romantic comedy", "love triangle", "love", "falling in love"],
      minRating: 7, minVotes: 80,
    },
  },
  "comedy-night": {
    // Short on purpose: an easy laugh should not take the whole evening.
    movie: { genres: [M.comedy], withoutGenres: [M.drama, M.horror, M.thriller, M.crime, M.war], minRating: 6.3, minVotes: 400, maxRuntime: 110 },
    tv: { genres: [T.comedy], withoutGenres: [T.drama, T.crime, T.kids, ...NOT_FICTION], minRating: 7, minVotes: 150, maxRuntime: 35 },
  },
  emotional: {
    movie: {
      genres: [M.drama],
      withoutGenres: [M.horror, M.action, M.comedy],
      keywords: ["grief", "loss of loved one", "tearjerker", "terminal illness", "family relationships", "father son relationship", "mother daughter relationship", "based on true story"],
      minRating: 7.2, minVotes: 400,
    },
    tv: {
      genres: [T.drama],
      withoutGenres: [T.crime, T.kids, T.actionAdventure, ...NOT_FICTION],
      keywords: ["grief", "loss of loved one", "tearjerker", "terminal illness", "family relationships", "family drama"],
      minRating: 7.4, minVotes: 80,
    },
  },
  futuristic: {
    movie: {
      genres: [M.scienceFiction],
      withoutGenres: [M.horror],
      keywords: ["dystopia", "future", "artificial intelligence (a.i.)", "space travel", "cyberpunk", "robot", "android", "space"],
      minRating: 6.6, minVotes: 500,
    },
    tv: {
      genres: [T.sciFiFantasy],
      withoutGenres: [T.kids, ...NOT_FICTION],
      keywords: ["dystopia", "future", "artificial intelligence (a.i.)", "space travel", "cyberpunk", "robot", "android", "space"],
      minRating: 7.2, minVotes: 100,
    },
  },
  "family-night": {
    movie: { genres: [M.family], withoutGenres: [M.horror, M.thriller, M.crime, M.war], minRating: 6.8, minVotes: 800, maxRuntime: 130 },
    tv: { genres: [T.family], withoutGenres: [T.crime, ...NOT_FICTION], minRating: 7.2, minVotes: 100 },
  },
  "horror-night": {
    movie: { genres: [M.horror], withoutGenres: [M.comedy, M.family], minRating: 6.3, minVotes: 500 },
    tv: {
      genres: [T.mystery, T.sciFiFantasy, T.drama],
      withoutGenres: [T.comedy, T.family, T.kids, ...NOT_FICTION],
      keywords: ["horror", "supernatural horror", "haunted house", "ghost", "zombie", "vampire", "demon", "monster"],
      minRating: 7, minVotes: 100,
    },
  },
};
