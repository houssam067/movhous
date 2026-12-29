/**
 * A stand-in for the TMDB API, used only by the automated tests.
 * All titles and people are invented. The site itself never uses this data.
 *
 *   GET  /__requests   the requests received so far
 *   POST /__fail       {"path": "/regex/", "status": 500} makes matching requests fail; {} clears it
 */
import { createServer } from "node:http";

const PORT = Number(process.env.FIXTURE_PORT ?? 4010);
const PER_PAGE = 20;

const names = {
  en: { 28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime", 99: "Documentary", 18: "Drama", 10751: "Family", 14: "Fantasy", 27: "Horror", 9648: "Mystery", 10749: "Romance", 878: "Science Fiction", 53: "Thriller", 10759: "Action & Adventure", 10765: "Sci-Fi & Fantasy" },
  ar: { 28: "حركة", 12: "مغامرة", 16: "رسوم متحركة", 35: "كوميديا", 80: "جريمة", 99: "وثائقي", 18: "دراما", 10751: "عائلي", 14: "فانتازيا", 27: "رعب", 9648: "غموض", 10749: "رومانسية", 878: "خيال علمي", 53: "إثارة", 10759: "حركة ومغامرة", 10765: "خيال علمي وفانتازيا" },
};
const movieGenres = [28, 12, 16, 35, 80, 99, 18, 10751, 14, 27, 9648, 10749, 878, 53];
const tvGenres = [10759, 16, 35, 80, 99, 18, 10751, 9648, 10765];
const keywords = { "time travel": 1, "time loop": 2, dream: 3, friendship: 4, heist: 5, detective: 6, grief: 7, robot: 8, ghost: 9, dystopia: 10 };

const words = [["Lantern", "Harbor"], ["Seventh", "Orchard"], ["Paper", "Comet"], ["Quiet", "Engine"], ["Salt", "Meridian"], ["Glass", "Parade"], ["Winter", "Signal"], ["Copper", "Tide"], ["Hollow", "Atlas"], ["Velvet", "Static"]];

function makeTitle(type, id) {
  const [a, b] = words[id % 10];
  const pool = type === "movie" ? movieGenres : tvGenres;
  const title = id === 107 ? "The Extraordinarily Long Voyage of the Lighthouse Keeper’s Forgotten Daughter" : `${a} ${b} ${id}`;
  const date = `${2024 - (id % 30)}-0${(id % 9) + 1}-15`;
  const genres = [pool[id % pool.length], pool[(id + 3) % pool.length]];
  return {
    id,
    media_type: type,
    ...(type === "movie" ? { title, original_title: title, release_date: date } : { name: title, original_name: title, first_air_date: date }),
    overview: `Invented synopsis for ${title}. A keeper of small secrets has one night to put things right before the tide comes in.`,
    // Every tenth title has no poster, to exercise the fallback.
    poster_path: id % 10 === 3 ? null : `/p${id}.jpg`,
    backdrop_path: `/b${id}.jpg`,
    vote_average: 6 + (id % 35) / 10,
    vote_count: id % 10 === 4 ? 0 : 200 + id * 7,
    popularity: id % 40,
    // The odd ones among the animated titles are from Japan.
    original_language: id % 4 === 2 ? "fr" : id % 2 && genres.includes(16) ? "ja" : "en",
    genre_ids: genres,
    adult: false,
  };
}
const catalogue = (type) => Array.from({ length: 700 }, (_, i) => makeTitle(type, i + 101));
const movies = catalogue("movie");
const series = catalogue("tv");
/** Titles that the site plays in full have real TMDB ids (src/shared/config/films.ts). Only their pages exist here; no list has them. */
const playable = { movie: [4808, 10331, 45745, 133701, 653, 961, 10378, 9761, 358332, 891761], tv: [33050] };
const runtimeOf = (id) => 80 + (id % 9) * 10;

const people = [
  { id: 9001, media_type: "person", name: "Ada Fixture", known_for_department: "Acting", profile_path: "/f1.jpg", known_for: [movies[0]] },
  { id: 9002, media_type: "person", name: "Bruno Example", known_for_department: "Directing", profile_path: null, known_for: [movies[1]] },
];

const paged = (all, page) => ({ page, results: all.slice((page - 1) * PER_PAGE, page * PER_PAGE), total_pages: Math.ceil(all.length / PER_PAGE), total_results: all.length });

function videosFor(id, language) {
  if (id === 102) return []; // no video at all
  if (id === 104 && !language.startsWith("en")) return []; // English only
  const lang = language.slice(0, 2);
  return [
    { key: `clip${id}xxxx`, name: "A quiet scene", site: "YouTube", type: "Clip", official: true, iso_639_1: lang, published_at: "2024-05-01T00:00:00Z" },
    { key: `fan${id}xxxxx`, name: "Fan trailer", site: "YouTube", type: "Trailer", official: false, iso_639_1: lang, published_at: "2024-06-01T00:00:00Z" },
    { key: "999999999", name: "Vimeo trailer", site: "Vimeo", type: "Trailer", official: true, iso_639_1: lang, published_at: "2024-07-01T00:00:00Z" },
    { key: `main${id}xxxx`, name: `Official trailer ${lang}`, site: "YouTube", type: "Trailer", official: true, iso_639_1: lang, published_at: "2024-04-01T00:00:00Z", size: 1080 },
    { key: `tease${id}xxx`, name: "First look", site: "YouTube", type: "Teaser", official: true, iso_639_1: lang, published_at: "2024-01-01T00:00:00Z" },
  ];
}

/** Film 101 has a dark English logo with the most votes, a light one and an Arabic one. Film 102 has only a dark one. Nothing else has any. */
function logosFor(type, id) {
  const logo = (name, language, vote_average) => ({ file_path: `/logo-${name}-${id}.svg`, iso_639_1: language, width: 900, height: 300, vote_average, vote_count: 3 });
  if (type !== "movie") return [];
  if (id === 101) return [logo("dark", "en", 8), logo("light", "en", 5), logo("light-ar", "ar", 1)];
  return id === 102 ? [logo("dark", "en", 8)] : [];
}

/** A plain field for every photo, and a bar in black or white for a logo. */
const picture = (name) => `<svg xmlns="http://www.w3.org/2000/svg" width="90" height="30">${name.includes("logo-") ? `<rect x="5" y="5" width="80" height="20" fill="${name.includes("dark") ? "#111" : "#fff"}"/>` : '<rect width="90" height="30" fill="#888"/>'}</svg>`;

/** Title 102 is offered nowhere, and France only has it for rent. */
function watchFor(id) {
  if (id === 102) return { results: {} };
  const p = (provider_id, provider_name, display_priority) => ({ provider_id, provider_name, display_priority, logo_path: `/l${provider_id}.jpg` });
  return { results: { US: { link: "", flatrate: [p(2, "Fixture Plus", 5), p(1, "Example Stream", 1)], buy: [p(3, "Sample Store", 2)] }, FR: { link: "", rent: [p(3, "Sample Store", 2)] } } };
}

/** Season 1 stays between 7.4 and 7.9. In season 2 the last episode is the best, and the first has no votes. */
function season(n) {
  if (n > 2) return null;
  return { season_number: n, name: `Season ${n}`, overview: "", air_date: `202${n}-02-01`, poster_path: `/s${n}.jpg`, episodes: Array.from({ length: 6 }, (_, i) => ({ id: n * 100 + i, episode_number: i + 1, name: `Chapter ${i + 1}`, overview: i === 5 ? "" : "Invented episode summary.", air_date: `202${n}-02-0${i + 1}`, runtime: 45, still_path: i ? `/e${i}.jpg` : null, vote_average: n === 1 ? 7.4 + i / 10 : 8.2 + i / 5, vote_count: n === 2 && i === 0 ? 0 : 12 })) };
}

/** Series 104 is still running: its season 2 has an episode for next year and one without a date. */
const withComing = (id, season) =>
  id === 104 && season?.season_number === 2
    ? { ...season, episodes: season.episodes.map((e, i) => (i < 4 ? e : { ...e, name: i === 5 ? "Episode 6" : e.name, still_path: null, air_date: i === 5 ? null : "2099-03-04", vote_count: 0 })) }
    : season;

function details(type, id, language) {
  const base = (type === "movie" ? movies : series).find((t) => t.id === id) ?? (playable[type].includes(id) ? makeTitle(type, id) : null);
  if (!base) return null;
  const lang = language.slice(0, 2);
  const cast = Array.from({ length: 8 }, (_, i) => ({ id: i ? 9100 + i : 9001, name: i ? `Cast Member ${i}` : "Ada Fixture", character: `Role ${i + 1}`, roles: [{ character: `Role ${i + 1}` }], profile_path: i % 3 ? `/f${i}.jpg` : null, order: i }));
  const crew = [
    { id: 9002, name: "Bruno Example", job: "Director", jobs: [{ job: "Director" }], profile_path: null },
    { id: 9002, name: "Bruno Example", job: "Writer", jobs: [{ job: "Writer" }], profile_path: null },
    { id: 9203, name: "Chloé Sample", job: "Original Music Composer", jobs: [{ job: "Original Music Composer" }], profile_path: null },
    { id: 9204, name: "Dev Placeholder", job: "Editor", jobs: [{ job: "Editor" }], profile_path: null },
  ];
  const others = (type === "movie" ? movies : series).filter((t) => t.id !== id);
  return {
    ...base,
    overview: lang !== "en" && id === 105 ? "" : base.overview,
    genres: base.genre_ids.map((g) => ({ id: g, name: names[lang][g] })),
    tagline: "Every light has a keeper.",
    runtime: runtimeOf(id),
    episode_run_time: [45],
    status: type === "movie" ? "Released" : "Returning Series",
    production_companies: [{ name: "Fixture Pictures" }, { name: "Example Studio" }],
    created_by: [{ id: 9002, name: "Bruno Example", profile_path: null }],
    // The newest episode came out up to eight days ago, which is one day too many for some.
    last_episode_to_air: { season_number: 2, episode_number: 1 + (id % 6), air_date: new Date(Date.now() - (id % 9) * 86_400_000).toISOString().slice(0, 10), runtime: 45 },
    number_of_seasons: 2,
    number_of_episodes: 12,
    seasons: [1, 2].map((n) => ({ season_number: n, name: `Season ${n}`, episode_count: 6, air_date: `202${n}-02-01`, poster_path: `/s${n}.jpg`, overview: "" })),
    [type === "movie" ? "credits" : "aggregate_credits"]: { cast, crew },
    videos: { results: videosFor(id, language) },
    images: { backdrops: [{ file_path: `/b${id}.jpg` }, { file_path: `/b${id}b.jpg` }, { file_path: `/b${id}c.jpg` }], posters: [{ file_path: `/lettered${id}.jpg`, iso_639_1: "en" }, { file_path: `/plain${id}.jpg`, iso_639_1: null }], logos: logosFor(type, id) },
    "watch/providers": watchFor(id),
    similar: paged(others.slice(20), 1),
    recommendations: paged(others.slice(40), 1),
    keywords: { [type === "movie" ? "keywords" : "results"]: [{ name: "time travel" }, { name: "dream" }] },
  };
}

function discover(type, q) {
  const list = (value) => (value ? value.split(/[|,]/).map(Number) : []);
  // As on TMDB: a comma asks for all of the genres, a line for any of them.
  const all = (q.get("with_genres") ?? "").includes(",");
  const wanted = list(q.get("with_genres"));
  const from = q.get("with_original_language");
  const none = list(q.get("without_genres"));
  const min = Number(q.get("vote_average.gte") ?? 0);
  const maxRuntime = Number(q.get("with_runtime.lte") ?? Infinity);
  const minVotes = Number(q.get("vote_count.gte") ?? 0);
  const year = q.get("primary_release_year") ?? q.get("first_air_date_year");
  const result = (type === "movie" ? movies : series).filter(
    (t) =>
      (!wanted.length || (all ? wanted.every((g) => t.genre_ids.includes(g)) : t.genre_ids.some((g) => wanted.includes(g)))) &&
      (!from || t.original_language === from) &&
      !t.genre_ids.some((g) => none.includes(g)) &&
      t.vote_average >= min &&
      t.vote_count >= minVotes &&
      runtimeOf(t.id) <= maxRuntime &&
      (!year || (t.release_date ?? t.first_air_date).startsWith(year)),
  );
  const sort = q.get("sort_by") ?? "popularity.desc";
  const key = { "vote_average.desc": "vote_average", "popularity.desc": "popularity" }[sort];
  return key ? result.sort((a, b) => b[key] - a[key]) : result.sort((a, b) => (b.release_date ?? b.first_air_date).localeCompare(a.release_date ?? a.first_air_date));
}

function answer(path, q) {
  const page = Number(q.get("page") ?? 1);
  const language = q.get("language") ?? "en-US";
  const lang = language.slice(0, 2);
  let m;
  if (path === "/configuration") return { images: { secure_base_url: "https://image.tmdb.org/t/p/" } };
  if ((m = /^\/genre\/(movie|tv)\/list$/.exec(path))) return { genres: (m[1] === "movie" ? movieGenres : tvGenres).map((id) => ({ id, name: names[lang][id] })) };
  if ((m = /^\/trending\/(all|movie|tv)\/(day|week)$/.exec(path))) {
    const all = m[1] === "movie" ? movies : m[1] === "tv" ? series : movies.flatMap((t, i) => [t, series[i]]);
    // The daily order differs from the weekly one, as it does on TMDB.
    if (m[2] === "week") return paged(all, page);
    // The five that open the homepage stay the same.
    const keep = m[1] === "all" ? 5 : 0;
    return paged([...all.slice(0, keep), ...all.slice(keep + 4), ...all.slice(keep, keep + 4)], page);
  }
  if ((m = /^\/(movie|tv)\/(popular|top_rated|now_playing)$/.exec(path))) return paged(m[1] === "movie" ? movies : series, page);
  if ((m = /^\/discover\/(movie|tv)$/.exec(path))) return paged(discover(m[1], q), page);
  if (path === "/search/keyword") {
    const name = q.get("query");
    return paged(name in keywords ? [{ id: 999, name: `${name} and more` }, { id: keywords[name], name }] : [], 1);
  }
  if ((m = /^\/search\/(multi|movie|tv|person)$/.exec(path))) {
    const query = q.get("query").toLowerCase();
    const year = q.get("primary_release_year") ?? q.get("first_air_date_year");
    const pool = { multi: [...people, ...movies, ...series], movie: movies, tv: series, person: people }[m[1]];
    return paged(pool.filter((t) => (t.title ?? t.name).toLowerCase().includes(query) && (!year || (t.release_date ?? t.first_air_date ?? "").startsWith(year))), page);
  }
  if ((m = /^\/(movie|tv)\/(\d+)$/.exec(path))) {
    const seasons = [...(q.get("append_to_response") ?? "").matchAll(/season\/(\d+)/g)].map(([key, n]) => [key, season(Number(n))]);
    return { ...details(m[1], Number(m[2]), language), ...Object.fromEntries(seasons.filter(([, found]) => found)) };
  }
  if ((m = /^\/list\/28$/.exec(path))) {
    const { results, ...rest } = paged(movies.slice(0, 98), page);
    return { ...rest, item_count: 98, items: results };
  }
  if ((m = /^\/(movie|tv)\/(\d+)\/videos$/.exec(path))) return { results: videosFor(Number(m[2]), language) };
  // Only season 2 has a trailer of its own, and only its episode 2 has a clip.
  if ((m = /^\/tv\/(\d+)\/season\/(\d+)\/videos$/.exec(path))) return { results: m[1] !== "102" && m[2] === "2" ? [{ key: "season2trailer", name: "Season two is here", site: "YouTube", type: "Trailer", official: true, iso_639_1: "en" }] : [] };
  if ((m = /^\/tv\/(\d+)\/season\/(\d+)\/episode\/(\d+)\/videos$/.exec(path))) return { results: m[1] !== "102" && m[2] === "2" && m[3] === "2" ? [{ key: "episodeclip2", name: "Inside chapter 2", site: "YouTube", type: "Clip", official: true, iso_639_1: "en" }] : [] };
  if ((m = /^\/tv\/(\d+)\/season\/(\d+)\/episode\/(\d+)$/.exec(path))) return withComing(Number(m[1]), season(Number(m[2])))?.episodes.find((e) => e.episode_number === Number(m[3]));
  if ((m = /^\/tv\/(\d+)\/season\/(\d+)$/.exec(path))) return withComing(Number(m[1]), season(Number(m[2])));
  if ((m = /^\/person\/(\d+)$/.exec(path))) {
    const person = people.find((p) => p.id === Number(m[1]));
    return person && { ...person, biography: "Invented biography.", birthday: "1980-03-02", deathday: null, place_of_birth: "Fixture City", combined_credits: { cast: movies.slice(0, 25).map((t) => ({ ...t, character: "Lead" })), crew: movies.slice(30, 34).map((t) => ({ ...t, job: "Director" })) } };
  }
  return null;
}

const requests = [];
let failure = null;

createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const send = (status, body) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };
  if (url.pathname.startsWith("/pictures/")) {
    res.writeHead(200, { "Content-Type": "image/svg+xml" });
    return res.end(picture(url.pathname));
  }
  if (url.pathname === "/__requests") return send(200, requests);
  if (url.pathname === "/__fail") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    return req.on("end", () => {
      const { path, status } = JSON.parse(body || "{}");
      failure = path ? { path: new RegExp(path), status } : null;
      send(200, {});
    });
  }
  requests.push({ path: url.pathname, query: Object.fromEntries(url.searchParams), auth: req.headers.authorization ?? null, agent: req.headers["user-agent"] ?? null });
  if (failure?.path.test(req.url)) return send(failure.status, { success: false });
  if (req.headers.authorization !== "Bearer fixture-token") return send(401, { success: false });
  const body = answer(url.pathname, url.searchParams);
  return body ? send(200, body) : send(404, { success: false });
}).listen(PORT, () => console.log(`Fixture TMDB on ${PORT}`));
