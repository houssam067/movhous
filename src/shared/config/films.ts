import type { MediaType } from "@/shared/types/title";

/**
 * Everything that can be watched in full on the site.
 *
 * A title belongs here only when its licence has been checked at `source`: public domain, an open licence, or
 * written permission from whoever owns it. A working address or an embed code is not a permission.
 * docs/PLAYBACK.md explains how to add one.
 */

export const SUBTITLE_LANGS = ["ar", "en"] as const;
export type SubtitleLang = (typeof SUBTITLE_LANGS)[number];

export interface VideoSource {
  src: string;
  type: string;
  height: number;
}

export interface SubtitleTrack {
  file: string;
  partial?: boolean;
}

export type CatalogEmbedProvider =
  | "vidsrc"
  | "vidsrc-me"
  | "embed-su"
  | "vidsrc-cc"
  | "vidsrc-net"
  | "vidlink"
  | "vidapi"
  | "yapgrid"
  | "autoembed"
  | "autoembed-cc"
  | "smashystream"
  | "superembed";

export type EmbedProvider = "youtube" | "vimeo" | "vaplayer" | CatalogEmbedProvider;

export interface Embed {
  provider: EmbedProvider;
  /** Provider upload ID, or IMDb ("tt...") / TMDB numeric ID for catalog embeds. */
  id: string;
  tmdbId?: string | number | null;
  imdbId?: string | null;
  mediaType?: MediaType;
  season?: number;
  episode?: number;
}

export interface Playable {
  sources: VideoSource[];
  embed?: Embed;
  subtitles: Partial<Record<SubtitleLang, SubtitleTrack>>;
}

export interface Licence {
  name: string;
  url: string;
  credit: string;
  source: string;
  usOnly?: boolean;
}

export interface FreeTitle {
  type: MediaType;
  id: number;
  licence: Licence;
}
export interface FreeFilm extends FreeTitle, Playable { type: "movie" }
export interface FreeSeries extends FreeTitle {
  type: "tv";
  seasons: Record<number, Record<number, Playable>>;
}

const WEBM = 'video/webm; codecs="vp9, opus"';

function commons(folder: string, file: string, heights: number[]): VideoSource[] {
  const name = encodeURIComponent(file.replaceAll(" ", "_")).replaceAll("(", "%28").replaceAll(")", "%29");
  const base = `https://upload.wikimedia.org/wikipedia/commons/transcoded/${folder}/${name}/${name}`;
  return [
    ...heights.map((height) => ({ src: `${base}.${height}p.vp9.webm`, type: WEBM, height })),
    { src: `${base}.360p.mpeg4.mov`, type: 'video/quicktime; codecs="mp4v"', height: 360 },
  ];
}
const commonsPage = (file: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replaceAll(" ", "_"))}`;

const CC = (kind: string, version: string) => ({ name: `CC ${kind.toUpperCase()} ${version}`, url: `https://creativecommons.org/licenses/${kind}/${version}/` });
const PUBLIC_DOMAIN_US = { name: "Public domain (US)", url: "https://creativecommons.org/publicdomain/mark/1.0/", usOnly: true };

const both = (slug: string): Playable["subtitles"] => ({ ar: { file: `${slug}.ar.srt` }, en: { file: `${slug}.en.srt` } });
const english = (slug: string): Playable["subtitles"] => ({ en: { file: `${slug}.en.srt` } });

const film = (id: number, playable: Playable, licence: Licence): FreeFilm => ({ type: "movie", id, ...playable, licence });

const SINTEL = "Sintel movie 4K.webm";
const TEARS = "Tears of Steel in 4k - Official Blender Foundation release.webm";
const BUNNY = "Big Buck Bunny 4K.webm";
const COSMOS = "Cosmos Laundromat - First Cycle - Official Blender Foundation release.webm";
const SPRITE = "Sprite Fright - Blender Open Movie-full movie.webm";
const CHARADE = "Charade (1963).webm";
const DEAD = "Night of the Living Dead (1968).webm";
const NOSFERATU = "Nosferatu (1922).webm";
const GENERAL = "The General (1926).webm";

const PIONEER = "pioneer.one.season1.720p.x264-vodo/Pioneer.One.SEASON1.720p.x264-VODO";
const THE_SCENE = "https://archive.org/download/the_scene_season_1";
const sceneEpisode = (path: string, base = THE_SCENE): Playable => ({ sources: [{ src: `${base}/${path}`, type: "video/mp4", height: 480 }], subtitles: {} });

export const FREE_TITLES: readonly (FreeFilm | FreeSeries)[] = [
  film(4808, { sources: commons("d/dc", CHARADE, [480, 240]), subtitles: both("charade") }, { ...PUBLIC_DOMAIN_US, credit: "Universal Pictures, 1963", source: commonsPage(CHARADE) }),
  film(10331, { sources: commons("2/24", DEAD, [1080, 480, 240]), subtitles: both("night-of-the-living-dead") }, { ...PUBLIC_DOMAIN_US, credit: "Image Ten, 1968", source: commonsPage(DEAD) }),
  film(45745, { sources: commons("f/f1", SINTEL, [1080, 480, 240]), embed: { provider: "youtube", id: "eRsGyueVLvQ" }, subtitles: both("sintel") }, { ...CC("by", "3.0"), credit: "Blender Foundation, durian.blender.org", source: commonsPage(SINTEL) }),
  {
    type: "tv",
    id: 33050,
    licence: { ...CC("by-nc-sa", "4.0"), credit: "Josh Bernhard and Bracey Smith, VODO", source: "https://archive.org/details/pioneer.one.season1.720p.x264-vodo" },
    seasons: {
      1: Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [n, {
        sources: [{ src: `https://archive.org/download/${PIONEER}/Pioneer.One.S01E0${n}.720p.x264-VODO.mp4`, type: "video/mp4", height: 480 }],
        subtitles: english(`pioneer-one-s1e${n}`),
      }])),
    },
  },
  {
    type: "tv",
    id: 91461,
    licence: { ...CC("by-nc-nd", "3.0"), credit: "Jun Group Productions", source: "https://archive.org/details/the_scene_season_1" },
    seasons: {
      1: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, sceneEpisode(`the_scene_xvid_episode_${i + 1}.mp4`)])),
      2: {
        ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, sceneEpisode(`welcometothescene_version2.0_xvid/episode2.${i}_xvid.mp4`)])),
        11: sceneEpisode("The%20Scene%20S02E11%20(11_20)-GFVjnXIm2us.mp4", "https://archive.org/download/TheSceneSeason2CompleteSeason"),
      },
    },
  },
  film(133701, { sources: commons("1/10", TEARS, [1080, 480, 240]), embed: { provider: "youtube", id: "R6MlUcmOul8" }, subtitles: { ar: { file: "tears-of-steel.ar.srt", partial: true }, en: { file: "tears-of-steel.en.srt" } } }, { ...CC("by", "3.0"), credit: "Blender Foundation, mango.blender.org", source: commonsPage(TEARS) }),
  film(653, { sources: commons("7/78", NOSFERATU, [1080, 480, 240]), subtitles: english("nosferatu") }, { ...PUBLIC_DOMAIN_US, credit: "Prana-Film, 1922", source: commonsPage(NOSFERATU) }),
  film(961, { sources: commons("e/ee", GENERAL, [1080, 480, 240]), subtitles: {} }, { ...PUBLIC_DOMAIN_US, credit: "Buster Keaton Productions, 1926", source: commonsPage(GENERAL) }),
  film(10378, { sources: commons("c/c0", BUNNY, [1080, 480, 240]), embed: { provider: "youtube", id: "aqz-KE-bpKQ" }, subtitles: both("big-buck-bunny") }, { ...CC("by", "3.0"), credit: "Blender Foundation, peach.blender.org", source: commonsPage(BUNNY) }),
  film(9761, { sources: [{ src: "https://archive.org/download/ElephantsDream/ed_hd.mp4", type: "video/mp4", height: 360 }], embed: { provider: "youtube", id: "TLkA0RELQ1g" }, subtitles: both("elephants-dream") }, { ...CC("by", "3.0"), credit: "Orange Open Movie Project, orange.blender.org", source: "https://archive.org/details/ElephantsDream" }),
  film(358332, { sources: commons("3/36", COSMOS, [1080, 480, 240]), embed: { provider: "youtube", id: "Y-rmzh0PI3c" }, subtitles: english("cosmos-laundromat") }, { ...CC("by-sa", "3.0"), credit: "Blender Foundation, gooseberry.blender.org", source: commonsPage(COSMOS) }),
  film(891761, { sources: commons("7/76", SPRITE, [1080, 480, 240]), embed: { provider: "youtube", id: "_cMxraX_5RE" }, subtitles: english("sprite-fright") }, { ...CC("by", "4.0"), credit: "Blender Studio, studio.blender.org", source: commonsPage(SPRITE) }),
];
