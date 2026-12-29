import type { MediaType } from "@/shared/types/title";

/**
 * Hidden Gems criteria. They are the same for every visitor and are shown on the page.
 *
 *  - minRating      the title is well liked
 *  - minVotes       by enough people for the score to mean something
 *  - maxVotes       but few enough that most people have not seen it
 *  - maxPopularity  and few people are looking it up now. TMDB's /discover has no popularity
 *                   filter, so this one is applied to the results after they arrive.
 *                   Series score far higher than films on TMDB, so they have their own limit.
 *
 * Change a default here, or override it with the GEMS_* environment variables. Visitors can move each
 * value on the page, within GEM_OPTIONS. Their choice lives in the address.
 */
export interface GemsCriteria {
  minRating: number;
  minVotes: number;
  maxVotes: number;
  maxPopularity: number;
}

const DEFAULTS: GemsCriteria = { minRating: 7.5, minVotes: 300, maxVotes: 4000, maxPopularity: 15 };
const TV_MAX_POPULARITY = 40;

function read(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  const value = raw ? Number(raw) : NaN;
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

export function gemsCriteria(type: MediaType = "movie"): GemsCriteria {
  return {
    minRating: read("GEMS_MIN_RATING", DEFAULTS.minRating),
    minVotes: read("GEMS_MIN_VOTES", DEFAULTS.minVotes),
    maxVotes: read("GEMS_MAX_VOTES", DEFAULTS.maxVotes),
    maxPopularity: type === "tv" ? read("GEMS_MAX_POPULARITY_TV", TV_MAX_POPULARITY) : read("GEMS_MAX_POPULARITY", DEFAULTS.maxPopularity),
  };
}

/** The address parameter of each criterion and the steps on offer. */
export const GEM_OPTIONS: Record<keyof GemsCriteria, { param: string; steps: number[] }> = {
  minRating: { param: "rating", steps: [6.5, 7, 7.5, 8, 8.5] },
  minVotes: { param: "minVotes", steps: [100, 300, 500, 1000] },
  maxVotes: { param: "maxVotes", steps: [1500, 2500, 4000, 8000] },
  maxPopularity: { param: "popularity", steps: [5, 10, 15, 25, 40, 80] },
};

/** The steps with the site's own default among them. */
export const gemSteps = (key: keyof GemsCriteria, defaults: GemsCriteria) =>
  [...new Set([...GEM_OPTIONS[key].steps, defaults[key]])].sort((a, b) => a - b);

/** Reads the visitor's choices. Only values on offer count, so nothing unchecked reaches TMDB. */
export function readGemsCriteria(params: Record<string, string | string[] | undefined>, defaults: GemsCriteria): GemsCriteria {
  const pick = (key: keyof GemsCriteria) => gemSteps(key, defaults).find((step) => String(step) === params[GEM_OPTIONS[key].param]) ?? defaults[key];
  return { minRating: pick("minRating"), minVotes: pick("minVotes"), maxVotes: pick("maxVotes"), maxPopularity: pick("maxPopularity") };
}
