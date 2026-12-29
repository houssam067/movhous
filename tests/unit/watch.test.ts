import { describe, expect, it } from "vitest";
import { bestOffer, parseCountry, regionOf, serviceUrl } from "@/shared/lib/watch";
import { toWatch } from "@/backend/tmdb/watch";

const p = (provider_id: number, display_priority: number) => ({ provider_id, provider_name: `Service ${provider_id}`, logo_path: `/l${provider_id}.jpg`, display_priority });

describe("toWatch", () => {
  it("keeps each service once and sorts by priority", () => {
    const watch = toWatch({ results: { US: { flatrate: [p(2, 9), p(1, 3), p(1, 3)], buy: [p(2, 9)] }, FR: { rent: [p(2, 9)] } } }, "en");
    expect(Object.keys(watch.providers)).toEqual(["1", "2"]);
    expect(watch.countries).toEqual([
      { code: "FR", name: "France", offers: { rent: [2] } },
      { code: "US", name: "United States", offers: { flatrate: [1, 2], buy: [2] } },
    ]);
  });

  it("always lists the default country, unless nothing is offered anywhere", () => {
    expect(toWatch({ results: { DE: { buy: [p(1, 1)] } } }, "ar").countries.map((c) => [c.code, c.name])).toEqual([["DE", "ألمانيا"], ["SA", "المملكة العربية السعودية"]]);
    expect(toWatch({ results: {} }, "en").countries).toEqual([]);
    expect(toWatch(undefined, "en").countries).toEqual([]);
  });

  it("leaves out unusable country codes and countries without an offer", () => {
    expect(toWatch({ results: { "../x": { buy: [p(1, 1)] }, ES: { link: "x" } } }, "en").countries).toEqual([]);
  });
});

describe("the visitor's country", () => {
  it("comes from the first language that names a region", () => {
    expect(regionOf(["fr", "fr-CA", "en-US"])).toBe("CA");
    expect(regionOf(["en", "es-419", "not a tag"])).toBe("");
  });

  it("ignores damaged storage", () => {
    expect(parseCountry('"BE"')).toBe("BE");
    for (const raw of [null, "BE", '"belgium"', "{}", "3"]) expect(parseCountry(raw)).toBe("");
  });
});

describe("the link of a service", () => {
  const title = { type: "movie", id: 1, name: "Love & Death/2" } as const;
  it("opens the service's own search, with the title safely written", () => {
    expect(serviceUrl(8, title, "US")).toBe("https://www.netflix.com/search?q=Love%20%26%20Death%2F2");
    expect(serviceUrl(2, title, "FR")).toBe("https://tv.apple.com/fr/search?term=Love%20%26%20Death%2F2");
  });
  it("treats the other numbers of a service alike", () => {
    expect(serviceUrl(10, title, "US")).toBe(serviceUrl(119, title, "US"));
  });
  it("falls back to TMDB's page of links", () => {
    expect(serviceUrl(15, title, "US")).toBe("https://www.themoviedb.org/movie/1/watch?locale=US");
  });
});

describe("the service behind the Watch button", () => {
  const title = { type: "tv", id: 1, name: "Dune" } as const;
  const offer = (us: object, country = "US") => bestOffer(toWatch({ results: { US: us } }, "en"), title, country);
  it("prefers a subscription, then free or with ads, then rent, then sale", () => {
    expect(offer({ buy: [p(2, 1)], rent: [p(3, 1)], ads: [p(538, 1)], flatrate: [p(8, 9)] })?.service).toBe("Service 8");
    expect(offer({ buy: [p(2, 1)], rent: [p(3, 1)], ads: [p(538, 1)] })?.service).toBe("Service 538");
    expect(offer({ buy: [p(2, 1)], rent: [p(3, 1)] })?.service).toBe("Service 3");
  });
  it("goes on to the next service when the first cannot be opened directly", () => {
    expect(offer({ flatrate: [p(9999, 1)], buy: [p(2, 1)] })).toEqual({ service: "Service 2", url: "https://tv.apple.com/us/search?term=Dune" });
  });
  it("names no service when it can only open TMDB's page, and is nothing without an offer", () => {
    expect(offer({ buy: [p(9999, 1)] })).toEqual({ service: null, url: "https://www.themoviedb.org/tv/1/watch?locale=US" });
    expect(offer({ buy: [p(2, 1)] }, "DE")).toBeNull();
  });
});
