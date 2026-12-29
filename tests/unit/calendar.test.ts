import { describe, expect, it } from "vitest";
import { formatDay, formatWeek } from "@/shared/i18n/format";
import { episodeOn, mondayOf, parseWeek, weekDays, weekLinks } from "@/shared/lib/calendar";

const today = "2026-12-27";

describe("weeks", () => {
  it("run from Monday to Sunday", () => {
    expect(mondayOf("2026-12-27")).toBe("2026-12-21");
    expect(mondayOf("2026-12-21")).toBe("2026-12-21");
  });

  it("go across New Year", () => {
    expect(weekDays("2026-12-28")).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
    expect(mondayOf("2027-01-01")).toBe("2026-12-28");
  });

  it("move any day to its Monday", () => {
    expect(parseWeek("2027-01-02", today)).toBe("2026-12-28");
  });

  it.each([undefined, "", "tomorrow", "2027-1-2", "2027-02-30", "2027-13-01", "2027-01-01T00:00", "1999-01-01", "2099-01-01"])("fall back to this week for %s", (value) => {
    expect(parseWeek(value, today)).toBe("2026-12-21");
  });

  it("end where the calendar ends", () => {
    expect(weekLinks("2026-12-21", today)).toEqual({ previous: "2026-12-14", next: "2026-12-28" });
    expect(weekLinks("2026-10-26", today).previous).toBeNull();
    expect(weekLinks("2027-06-21", today).next).toBeNull();
  });
});

describe("episodeOn", () => {
  const last = { season_number: 2, episode_number: 5, air_date: "2026-12-20" };
  const next = { season_number: 2, episode_number: 6, air_date: "2026-12-27" };
  it("names an episode only for its own day", () => {
    expect(episodeOn("2026-12-27", next, last)).toEqual({ season: 2, number: 6 });
    expect(episodeOn("2026-12-20", next, last)).toEqual({ season: 2, number: 5 });
    expect(episodeOn("2027-01-03", next, last)).toBeNull();
    expect(episodeOn("2026-12-27", null, undefined)).toBeNull();
  });
});

describe("dates in words", () => {
  it("keep the day in both languages", () => {
    expect(formatDay("en", "2027-01-01")).toEqual({ weekday: "Fri", date: "Jan 1", full: "Friday, January 1" });
    expect(formatDay("ar", "2027-01-01").full).toBe("الجمعة، 1 يناير");
    expect(formatWeek("en", "2026-12-28")).toMatch(/December 28, 2026.*January 3, 2027/);
  });
});
