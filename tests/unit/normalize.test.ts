import { describe, expect, it } from "vitest";
import { toCrew, toFilmography, toPaged, toTitle, toTitles, toVideos } from "@/backend/tmdb/normalize";

describe("TMDB responses", () => {
  it("turns movies and series into one shape", () => {
    expect(toTitle({ id: 1, title: "A", release_date: "2020-05-01", vote_average: 7.26, vote_count: 10 }, "movie")).toMatchObject({ type: "movie", title: "A", year: 2020, rating: 7.3 });
    expect(toTitle({ id: 2, name: "B", first_air_date: "2019-01-01" }, "tv")).toMatchObject({ type: "tv", title: "B", year: 2019 });
  });

  it("survives missing data without inventing any", () => {
    expect(toTitle({ id: 1, title: "A", release_date: "", overview: null, vote_average: 0, vote_count: 0 }, "movie")).toMatchObject({
      date: null, year: null, overview: "", poster: null, backdrop: null, rating: null,
    });
    expect(toTitle({ id: 1 }, "movie")).toBeNull();
  });

  it("drops people, adult titles and duplicates from title lists", () => {
    const list = [{ id: 1, title: "A", media_type: "movie" }, { id: 1, title: "A", media_type: "movie" }, { id: 1, name: "A", media_type: "tv" }, { id: 3, name: "P", media_type: "person" }, { id: 4, title: "X", media_type: "movie", adult: true }];
    expect(toTitles(list).map((t) => `${t.type}-${t.id}`)).toEqual(["movie-1", "tv-1"]);
  });

  it("never offers a page TMDB would reject", () => {
    expect(toPaged({ page: 1, results: [], total_pages: 48_000, total_results: 9 }, (r) => r).totalPages).toBe(500);
  });

  it("keeps only YouTube videos with a safe key", () => {
    const video = { name: "T", type: "Trailer", site: "YouTube" };
    expect(toVideos([{ ...video, key: "dQw4w9WgXcQ" }, { ...video, key: "123456789", site: "Vimeo" }, { ...video, key: "\"><script>" }]).map((v) => v.key)).toEqual(["dQw4w9WgXcQ"]);
  });

  it("merges several jobs of one person", () => {
    expect(toCrew([{ id: 1, name: "A", job: "Writer" }, { id: 1, name: "A", job: "Director" }, { id: 2, name: "B", job: "Catering" }])).toEqual([{ id: 1, name: "A", role: "Writer, Director", profile: null }]);
  });

  it("sorts a filmography newest first and merges roles", () => {
    const film = (id: number, date: string, job: string) => ({ id, title: `F${id}`, media_type: "movie", release_date: date, job });
    const result = toFilmography([film(1, "2001-01-01", "Writer"), film(2, "2020-01-01", "Writer"), film(1, "2001-01-01", "Producer")]);
    expect(result.map((t) => [t.id, t.role])).toEqual([[2, "Writer"], [1, "Writer, Producer"]]);
  });
});
