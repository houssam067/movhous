import { describe, expect, it } from "vitest";
import { en } from "@/shared/i18n/en";
import { ar } from "@/shared/i18n/ar";
import { fmt, formatDate, formatNumber, formatRuntime, plural } from "@/shared/i18n/format";
import { parseId, slugify, titlePath } from "@/shared/lib/paths";
import { imageSrc, tmdbImageUrl } from "@/shared/lib/tmdb-image";

const strings = (value: unknown, path = ""): [string, string][] =>
  typeof value === "string" ? [[path, value]] : Object.entries(value as object).flatMap(([k, v]) => strings(v, `${path}.${k}`));
const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

/** Names that stay in Latin letters in every language. */
const LATIN_ONLY: [string, string][] = [[".footer.rights", "© {year} MOVhous"], [".privacy.sections.4.title", "TMDB"]];

describe("languages", () => {
  // Arabic has six plural forms where English has two, so forms are compared as one text.
  const isForms = (value: unknown) => typeof value === "object" && value !== null && "other" in value && Object.values(value).every((v) => typeof v === "string");
  const texts = (value: unknown, path = ""): [string, string][] =>
    typeof value === "string" ? [[path, value]] : isForms(value) ? [[path, (value as { other: string }).other]] : Object.entries(value as object).flatMap(([k, v]) => texts(v, `${path}.${k}`));

  it.each([["Arabic", ar]])("has the same texts and placeholders in English and %s", (_, dictionary) => {
    const translated = new Map(texts(dictionary));
    const english = texts(en);
    expect([...translated.keys()].sort()).toEqual(english.map(([k]) => k).sort());
    for (const [key, text] of english) expect([key, placeholders(translated.get(key)!)]).toEqual([key, placeholders(text)]);
  });

  it("leaves no English in the Arabic texts", () => {
    const english = new Map(strings(en));
    const left = strings(ar).filter(([, text]) => /[a-z]/i.test(text.replace(/\{\w+\}/g, "")) && !/[\u0600-\u06FF]/.test(text));
    expect(left).toEqual(LATIN_ONLY);
    // The same words as in English: only signs, never a sentence.
    expect(strings(ar).filter(([key, text]) => english.get(key) === text && /[a-z]/i.test(text.replace(/\{\w+\}/g, ""))).map(([key]) => key)).toEqual(LATIN_ONLY.map(([key]) => key));
  });

  it("has every plural form that Arabic uses", () => {
    const rule = new Intl.PluralRules("ar");
    const forms = [0, 1, 2, 3, 11, 100].map((n) => rule.select(n));
    expect(forms).toEqual(["zero", "one", "two", "few", "many", "other"]);
    const walk = (value: unknown, path: string): string[] =>
      isForms(value) ? forms.filter((f) => !(f in (value as object))).map((f) => `${path}.${f}`) : typeof value === "object" ? Object.entries(value as object).flatMap(([k, v]) => walk(v, `${path}.${k}`)) : [];
    expect(walk(ar, "")).toEqual([]);
  });

  it("writes Arabic with one style of digits", () => {
    expect(formatNumber("ar", 12345)).toBe("12,345");
    expect(formatDate("ar", "2026-12-29")).toBe("29 ديسمبر 2026");
    expect(formatRuntime("ar", 125)).toBe("2 س 5 د");
    expect(JSON.stringify(ar)).not.toMatch(/[\u0660-\u0669\u06F0-\u06F9]/);
  });

  it("formats numbers, plurals and runtimes for each language", () => {
    expect(plural("en", 0, en.common.results)).toBe("0 results");
    expect([0, 1, 2, 5, 40, 140].map((n) => plural("ar", n, ar.common.results))).toEqual(["لا نتائج", "نتيجة واحدة", "نتيجتان", "5 نتائج", "40 نتيجة", "140 نتيجة"]);
    expect(formatRuntime("en", 125)).toBe("2h 5m");
    expect(fmt("{a} {b}", { a: 1 })).toBe("1 {b}");
  });
});

describe("addresses", () => {
  it("makes readable, shareable paths", () => {
    expect(titlePath("ar", { type: "movie", id: 194, title: "Le Fabuleux Destin d’Amélie Poulain" })).toBe("/ar/movie/194-le-fabuleux-destin-d-amelie-poulain");
    expect(slugify("千と千尋の神隠し")).toBe("");
    expect(titlePath("en", { type: "movie", id: 129, title: "千と千尋の神隠し" })).toBe("/en/movie/129");
  });

  it("accepts only real ids", () => {
    expect(parseId("603-the-matrix")).toBe(603);
    expect(["abc", "0", "-1", "603abc", "99999999999"].map(parseId)).toEqual([null, null, null, null, null]);
  });
});

describe("image sizes", () => {
  it("picks the smallest TMDB size that is large enough", () => {
    expect(tmdbImageUrl(imageSrc("poster", "/a.jpg"), 185)).toBe("https://image.tmdb.org/t/p/w185/a.jpg");
    expect(tmdbImageUrl(imageSrc("poster", "/a.jpg"), 200)).toBe("https://image.tmdb.org/t/p/w342/a.jpg");
    expect(tmdbImageUrl(imageSrc("backdrop", "/a.jpg"), 4000)).toBe("https://image.tmdb.org/t/p/original/a.jpg");
    expect(tmdbImageUrl(imageSrc("backdrop", "/a.jpg"), 1200)).toBe("https://image.tmdb.org/t/p/w1280/a.jpg");
  });
});
