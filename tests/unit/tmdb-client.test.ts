import { beforeEach, describe, expect, it, vi } from "vitest";
import { tmdb } from "@/backend/tmdb/client";

const json = (body: unknown, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
const mockFetch = (...responses: (Response | Error)[]) => {
  const mock = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>(async () => {
    const next = responses.length > 1 ? responses.shift()! : responses[0];
    if (next instanceof Error) throw next;
    return next.clone();
  });
  vi.stubGlobal("fetch", mock);
  return mock;
};

beforeEach(() => {
  vi.stubEnv("TMDB_ACCESS_TOKEN", "secret-token");
  vi.stubEnv("TMDB_API_KEY", "");
  // Retries wait a little; the tests should not.
  vi.stubGlobal("setTimeout", (run: () => void) => { queueMicrotask(run); return 0; });
});

describe("TMDB client", () => {
  it("sends the token in a header and never in the address", async () => {
    const fetch = mockFetch(json({ ok: true }));
    await expect(tmdb("/movie/1", { language: "en-US", page: null, query: "" })).resolves.toEqual({ ok: true });
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toBe("https://api.themoviedb.org/3/movie/1?language=en-US");
    expect(init.headers).toMatchObject({ Authorization: "Bearer secret-token" });
  });

  it("falls back to the API key when there is no token", async () => {
    vi.stubEnv("TMDB_ACCESS_TOKEN", "");
    vi.stubEnv("TMDB_API_KEY", "short-key");
    const fetch = mockFetch(json({}));
    await tmdb("/movie/1");
    expect(fetch.mock.calls[0][0].searchParams.get("api_key")).toBe("short-key");
  });

  it("reports missing credentials without calling TMDB", async () => {
    vi.stubEnv("TMDB_ACCESS_TOKEN", " ");
    const fetch = mockFetch(json({}));
    await expect(tmdb("/movie/1")).rejects.toMatchObject({ kind: "missing-credentials" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("retries after a rate limit and then succeeds", async () => {
    const fetch = mockFetch(json({}, 429, { "retry-after": "1" }), json({ id: 1 }));
    await expect(tmdb("/movie/1")).resolves.toEqual({ id: 1 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("gives up after three rate limits", async () => {
    const fetch = mockFetch(json({}, 429));
    await expect(tmdb("/movie/1")).rejects.toMatchObject({ kind: "rate-limited" });
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("retries network failures and hides the address from the error", async () => {
    vi.stubEnv("TMDB_ACCESS_TOKEN", "");
    vi.stubEnv("TMDB_API_KEY", "short-key");
    const fetch = mockFetch(new Error("connect ECONNREFUSED api_key=short-key"));
    const error: Error = await tmdb("/movie/1").then(() => new Error("resolved"), (e) => e);
    expect(error).toMatchObject({ kind: "unavailable" });
    expect(error.message).not.toContain("short-key");
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("keeps the reason but no secret, however the error holds it", async () => {
    vi.stubEnv("TMDB_ACCESS_TOKEN", "test/token+1");
    vi.stubEnv("TMDB_API_KEY", "short-key");
    const cause = Object.assign(new Error("https://host/3?api_key=other-key&page=1 authorization: Bearer another.one"), { code: "ECONNRESET" });
    mockFetch(new Error("failed with test/token+1 and test%2Ftoken%2B1 and short-key", { cause }));
    const error: Error = await tmdb("/movie/1").then(() => new Error("resolved"), (e) => e);
    expect(error.message).toContain("ECONNRESET");
    expect(error.message).toContain("page=1");
    for (const secret of ["test/token+1", "test%2Ftoken%2B1", "short-key", "other-key", "another.one"]) expect(error.message + error.stack).not.toContain(secret);
    expect(error.cause).toBeUndefined();
  });

  it.each([[401, "invalid-credentials"], [404, "not-found"], [422, "bad-request"]])("does not retry a %i", async (status, kind) => {
    const fetch = mockFetch(json({}, status));
    await expect(tmdb("/movie/1")).rejects.toMatchObject({ kind });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("never runs more than 20 requests at once", async () => {
    let running = 0;
    let peak = 0;
    vi.stubGlobal("fetch", async () => {
      peak = Math.max(peak, ++running);
      await new Promise((resolve) => setImmediate(resolve));
      running--;
      return json({});
    });
    await Promise.all(Array.from({ length: 60 }, (_, i) => tmdb(`/movie/${i}`)));
    expect(peak).toBe(20);
  });
});
