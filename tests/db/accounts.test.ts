import { createServer, type AddressInfo } from "node:net";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as me } from "@/app/api/account/route";
import { POST as remove } from "@/app/api/account/delete/route";
import { GET as download } from "@/app/api/account/export/route";
import { POST as forgot } from "@/app/api/account/forgot/route";
import { POST as login } from "@/app/api/account/login/route";
import { POST as logout } from "@/app/api/account/logout/route";
import { POST as password } from "@/app/api/account/password/route";
import { GET as fromGoogle } from "@/app/api/account/google/callback/route";
import { GET as toGoogle } from "@/app/api/account/google/start/route";
import { DELETE as removeProfile, PATCH as changeProfile } from "@/app/api/account/profiles/[id]/route";
import { POST as sync } from "@/app/api/account/profiles/[id]/sync/route";
import { POST as addProfile } from "@/app/api/account/profiles/route";
import { POST as reset } from "@/app/api/account/reset/route";
import { POST as signup } from "@/app/api/account/signup/route";
import type { Account } from "@/shared/lib/account";
import type { Entry } from "@/shared/lib/sync";
import { db } from "@/backend/db/pool";

// What a route leaves for after its answer.
const work = vi.hoisted(() => [] as Promise<unknown>[]);
vi.mock("next/server", () => ({ after: (run: () => Promise<unknown>) => { work.push(run()); } }));

const HOST = "rideau.test";
const PASSWORD = "a long enough one";

interface Options { cookie?: string; origin?: string | null; type?: string; address?: string; method?: string }
const request = (body?: unknown, { cookie, origin = `http://${HOST}`, type = "application/json", address = "192.0.2.1", method = "POST" }: Options = {}) =>
  new Request(`http://${HOST}/api/account`, {
    method,
    headers: { host: HOST, "x-forwarded-for": address, ...(origin && { origin }), ...(cookie && { cookie }), ...(method !== "GET" && { "content-type": type }) },
    ...(method !== "GET" && { body: JSON.stringify(body ?? {}) }),
  });
const get = (cookie?: string) => request(undefined, { cookie, method: "GET" });
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const cookieOf = (response: Response) => response.headers.get("set-cookie")!.split(";")[0];
const person = (email: string, more = {}) => ({ email, password: PASSWORD, name: "Ada", avatar: "reel", ...more });
const code = async (response: Response) => [response.status, (await response.json()).error];

async function newPerson(email: string) {
  const response = await signup(request(person(email)));
  expect(response.status).toBe(201);
  return { account: (await response.json()) as Account, cookie: cookieOf(response) };
}
const film = (id: number, savedAt = 1_700_000_000_000 + id) => ({ type: "movie", id, title: `Film ${id}`, year: 2020, poster: "/p.jpg", backdrop: null, rating: 7, savedAt });
const favorite = (id: number, savedAt?: number) => ({ list: "favorites", data: film(id, savedAt) });
const syncOf = async (id: string, cookie: string, body: unknown) => ((await (await sync(request(body, { cookie }), at(id))).json()) as { entries: Entry[] }).entries;

const CLIENT = "client.apps.googleusercontent.com";
const person2 = { sub: "1234567890", email: "Grace@Example.com", email_verified: true, given_name: "Grace" };

/** Goes to Google and comes back, with an answer of Google's that says `claims`. */
async function throughGoogle(claims: Record<string, unknown> = {}, { state, cookie, address = "192.0.2.1" }: { state?: string; cookie?: string; address?: string } = {}) {
  const left = toGoogle(new Request(`http://${HOST}/api/account/google/start?lang=en&next=/en/history`));
  const asked = new URL(left.headers.get("location")!).searchParams;
  const sent = vi.fn<(url: string, init: { body: URLSearchParams }) => Promise<Response>>(async () => {
    const body = { iss: "https://accounts.google.com", aud: CLIENT, exp: Date.now() / 1000 + 60, nonce: asked.get("nonce"), ...person2, ...claims };
    return Response.json({ id_token: `h.${Buffer.from(JSON.stringify(body)).toString("base64url")}.s` });
  });
  vi.stubGlobal("fetch", sent);
  const response = await fromGoogle(new Request(`http://${HOST}/api/account/google/callback?code=abc&state=${state ?? asked.get("state")}`, { headers: { host: HOST, "x-forwarded-for": address, cookie: cookie ?? cookieOf(left) } }));
  vi.unstubAllGlobals();
  return { asked, sent, to: response.headers.get("location"), cookies: response.headers.getSetCookie() };
}

describe("Google", () => {
  beforeEach(() => { vi.stubEnv("GOOGLE_CLIENT_ID", CLIENT); vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret"); vi.stubEnv("SITE_URL", "https://movhous.example"); });

  it("makes an account the first time and opens it the next, also when the address has changed", async () => {
    const { asked, sent, to, cookies } = await throughGoogle();
    expect(asked.get("redirect_uri")).toBe("https://movhous.example/api/account/google/callback");
    expect([asked.get("code_challenge_method"), asked.get("scope")]).toEqual(["S256", "openid email profile"]);
    expect(sent.mock.calls[0][0]).toBe("https://oauth2.googleapis.com/token");
    const verifier = sent.mock.calls[0][1].body.get("code_verifier")!;
    expect((await import("node:crypto")).createHash("sha256").update(verifier).digest("base64url")).toBe(asked.get("code_challenge"));
    expect(to).toBe("/en/history");
    expect(cookies.some((c) => c.startsWith("rideau_login=google;"))).toBe(true);
    const session = cookies.find((c) => c.startsWith("rideau_session="))!.split(";")[0];
    const first = await (await me(get(session))).json();
    expect(first).toMatchObject({ email: "grace@example.com", profiles: [{ name: "Grace" }] });
    const again = await throughGoogle({ email: "new@example.com" });
    const second = await (await me(get(again.cookies.find((c) => c.startsWith("rideau_session="))!.split(";")[0]))).json();
    expect(second.id).toBe(first.id);
    expect((await db().query("SELECT 1 FROM users")).rowCount).toBe(1);
    // It has no password: guessing one does not open it, and deleting asks for the address.
    expect(await code(await login(request({ email: "grace@example.com", password: PASSWORD })))).toEqual([401, "wrong"]);
    expect(await code(await remove(request({ email: "other@example.com" }, { cookie: session })))).toEqual([401, "wrong"]);
    expect((await remove(request({ email: "grace@example.com" }, { cookie: session }))).status).toBe(200);
    expect((await db().query("SELECT 1 FROM identities")).rowCount).toBe(0);
  });

  it("never opens an account that has a password", async () => {
    await newPerson("grace@example.com");
    const { to, cookies } = await throughGoogle();
    expect(to).toBe("/en/login?problem=exists");
    expect(cookies.some((c) => c.startsWith("rideau_session="))).toBe(false);
  });

  it("refuses an answer that is not Google's, not for this site, not for this visit, too old, or about an unchecked address", async () => {
    for (const claims of [{ iss: "https://evil.example" }, { aud: "other" }, { nonce: "other" }, { exp: 1 }, { email_verified: false }, { sub: "" }]) expect((await throughGoogle(claims)).to).toBe("/en/login?problem=google");
    const forged = await throughGoogle({}, { state: "x".repeat(43) });
    expect(forged.to).toBe("/en/login?problem=google");
    expect(forged.sent).not.toHaveBeenCalled();
    expect((await throughGoogle({}, { cookie: "a=b" })).to).toBe("/en/login?problem=google");
    expect((await db().query("SELECT 1 FROM users")).rowCount).toBe(0);
  });

  it("says that it is off without its keys", () => {
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    expect(toGoogle(new Request(`http://${HOST}/api/account/google/start?lang=ar`)).headers.get("location")).toBe("/ar/login?problem=off");
  });
});

it("gives a profile another avatar, only to its owner and only one that exists", async () => {
  const { account, cookie } = await newPerson("ada@example.com");
  const other = await newPerson("bo@example.com");
  const change = (avatar: unknown, by = cookie) => changeProfile(request({ avatar }, { cookie: by, method: "PATCH" }), at(account.profiles[0].id));
  expect((await (await change("me200010230")).json()).avatar).toBe("me200010230");
  expect(await code(await change("me999999999"))).toEqual([400, "bad-request"]);
  expect(await code(await change("star", other.cookie))).toEqual([404, "missing"]);
});

beforeEach(async () => { await db().query("TRUNCATE users, attempts CASCADE"); });
afterAll(() => db().end());

describe("sign-up and login", () => {
  it("makes an account, and keeps neither the password nor the token", async () => {
    const response = await signup(request(person("  Ada@Example.com ")));
    const cookie = response.headers.get("set-cookie")!;
    expect(cookie).toMatch(/^rideau_session=[\w-]{43}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=2592000$/);
    expect(await response.json()).toMatchObject({ email: "ada@example.com", profiles: [{ name: "Ada", avatar: "reel" }] });
    const all = JSON.stringify((await db().query("SELECT u.*, encode(s.token_hash, 'hex') AS hash FROM users u JOIN sessions s ON s.user_id = u.id")).rows);
    expect(all).toContain("scrypt$17$8$1$");
    expect(all).not.toContain(PASSWORD);
    expect(all).not.toContain(cookieOf(response).split("=")[1]);
    expect((await me(get(cookieOf(response)))).status).toBe(200);
  });

  it("marks the cookie Secure in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect((await signup(request(person("ada@example.com")))).headers.get("set-cookie")).toMatch(/; Secure$/);
  });

  it("refuses what is not an email, a password or a name, and an email that is taken", async () => {
    await newPerson("ada@example.com");
    expect(await code(await signup(request(person("ada"))))).toEqual([400, "email"]);
    expect(await code(await signup(request(person("b@example.com", { password: "too short" }))))).toEqual([400, "password"]);
    expect(await code(await signup(request(person("b@example.com", { name: " \0 " }))))).toEqual([400, "name"]);
    expect(await code(await signup(request(person("b@example.com", { avatar: "x" }))))).toEqual([400, "bad-request"]);
    expect(await code(await signup(request(person("ADA@example.com"))))).toEqual([409, "taken"]);
    expect((await db().query("SELECT 1 FROM users")).rowCount).toBe(1);
  });

  it("takes long passwords and any characters", async () => {
    const long = "é🎬 '; DROP TABLE users; -- ".repeat(20);
    expect((await signup(request(person("ada@example.com", { password: long })))).status).toBe(201);
    expect((await login(request({ email: "ada@example.com", password: long }))).status).toBe(200);
    expect((await login(request({ email: "ada@example.com", password: `${long}x` }))).status).toBe(401);
  });

  it("answers a wrong email and a wrong password alike, after a similar time", async () => {
    await newPerson("ada@example.com");
    const timed = async (body: object) => {
      const start = performance.now();
      const answer = await code(await login(request(body)));
      return { answer, time: performance.now() - start };
    };
    await timed({ email: "ada@example.com", password: "warming up now" });
    const known = await timed({ email: "ada@example.com", password: "not the right one" });
    const unknown = await timed({ email: "nobody@example.com", password: "not the right one" });
    expect(known.answer).toEqual([401, "wrong"]);
    expect(unknown.answer).toEqual(known.answer);
    expect(unknown.time / known.time).toBeGreaterThan(0.4);
    expect(unknown.time / known.time).toBeLessThan(2.5);
  });

  it("starts a new session at each login and ends the one before in that browser", async () => {
    const { cookie } = await newPerson("ada@example.com");
    const again = await login(request({ email: "ada@example.com", password: PASSWORD }, { cookie }));
    expect(cookieOf(again)).not.toBe(cookie);
    expect((await me(get(cookie))).status).toBe(401);
    expect((await me(get(cookieOf(again)))).status).toBe(200);
  });

  it("ends a session at logout and when its time is over", async () => {
    const { cookie } = await newPerson("ada@example.com");
    const out = await logout(request({}, { cookie }));
    expect(out.headers.get("set-cookie")).toMatch(/^rideau_session=; .*Max-Age=0/);
    expect((await me(get(cookie))).status).toBe(401);
    const late = cookieOf(await login(request({ email: "ada@example.com", password: PASSWORD })));
    await db().query("UPDATE sessions SET expires_at = now() - interval '1 second'");
    expect((await me(get(late))).status).toBe(401);
    expect((await me(get())).status).toBe(401);
  });
});

describe("limits and origin", () => {
  it("stops guessing one password, also from many addresses at once", async () => {
    await newPerson("ada@example.com");
    const tries = await Promise.all(Array.from({ length: 14 }, (_, i) => login(request({ email: "ada@example.com", password: "guess number x" }, { address: `198.51.100.${i}` }))));
    // Attempts at the same moment all count against each other, so fewer than ten may be looked at, but never more.
    expect(tries.every((r) => r.status === 401 || r.status === 429)).toBe(true);
    expect(tries.filter((r) => r.status === 401).length).toBeLessThanOrEqual(10);
    expect(await code(await login(request({ email: "ada@example.com", password: PASSWORD })))).toEqual([429, "limit"]);
    await db().query("UPDATE attempts SET at = at - interval '16 minutes'");
    expect((await login(request({ email: "ada@example.com", password: PASSWORD }))).status).toBe(200);
  });

  it("limits new accounts per address, and keeps no address in the clear", async () => {
    await db().query("INSERT INTO attempts (key) SELECT sha256('signup-address:192.0.2.1') FROM generate_series(1, 20)");
    expect(await code(await signup(request(person("ada@example.com"))))).toEqual([429, "limit"]);
    expect((await signup(request(person("ada@example.com"), { address: "192.0.2.9" }))).status).toBe(201);
  });

  it("refuses changes from another site, without an origin, or as a form", async () => {
    const { account, cookie } = await newPerson("ada@example.com");
    const bad: Options[] = [{ origin: "https://evil.example" }, { origin: null }, { origin: "null" }, { type: "text/plain" }];
    for (const options of bad) {
      expect((await login(request({ email: "ada@example.com", password: PASSWORD }, options))).status).toBe(400);
      expect((await remove(request({ password: PASSWORD }, { ...options, cookie }))).status).toBe(400);
      expect((await sync(request({ put: [favorite(1)] }, { ...options, cookie }), at(account.profiles[0].id))).status).toBe(400);
      expect((await logout(request({}, { ...options, cookie }))).status).toBe(400);
    }
    expect((await me(get(cookie))).status).toBe(200);
  });

  it("says only that accounts are off when the database fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("DATABASE_URL", "postgres://rideau:secret-word@127.0.0.1:1/none");
    expect(await code(await login(request({ email: "ada@example.com", password: PASSWORD })))).toEqual([503, "off"]);
    vi.stubEnv("DATABASE_URL", "");
    expect(await code(await login(request({ email: "ada@example.com", password: PASSWORD })))).toEqual([503, "off"]);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/secret-word|ada@|long enough/);
  });
});

describe("what belongs to a person", () => {
  it("cannot be read or changed by anyone else", async () => {
    const ada = await newPerson("ada@example.com");
    const bo = await newPerson("bo@example.com");
    const own = ada.account.profiles[0].id;
    await syncOf(own, ada.cookie, { put: [favorite(1)] });
    expect(await code(await sync(request({}, { cookie: bo.cookie }), at(own)))).toEqual([404, "missing"]);
    expect(await code(await sync(request({ put: [favorite(2)], drop: [{ list: "favorites", type: "movie", id: 1 }] }, { cookie: bo.cookie }), at(own)))).toEqual([404, "missing"]);
    await addProfile(request({ name: "Second", avatar: "star" }, { cookie: bo.cookie }));
    expect(await code(await removeProfile(request({}, { cookie: bo.cookie, method: "DELETE" }), at(own)))).toEqual([404, "missing"]);
    expect(await code(await sync(request({}), at(own)))).toEqual([401, "signed-out"]);
    expect(await code(await sync(request({}, { cookie: ada.cookie }), at("' OR 1=1 --")))).toEqual([404, "missing"]);
    expect(JSON.stringify(await (await download(get(bo.cookie))).json())).not.toContain("Film 1");
    expect((await syncOf(own, ada.cookie, {})).map((e) => e.id)).toEqual([1]);
  });

  it("follows the person: two browsers change one profile and neither loses anything", async () => {
    const { account, cookie } = await newPerson("ada@example.com");
    const other = cookieOf(await login(request({ email: "ada@example.com", password: PASSWORD })));
    const id = account.profiles[0].id;
    await syncOf(id, cookie, { put: [favorite(1), favorite(2)] });
    const seen = await syncOf(id, other, { put: [favorite(3), { list: "watching", data: { title: film(9), episode: null, time: 60, duration: 600 } }], drop: [{ list: "favorites", type: "movie", id: 1 }] });
    expect(seen.map((e) => `${e.list} ${e.id}`)).toEqual(["watching 9", "favorites 3", "favorites 2"]);
    expect(await syncOf(id, cookie, {})).toEqual(seen);
  });

  it("brings titles along without changing those already there", async () => {
    const { account, cookie } = await newPerson("ada@example.com");
    const id = account.profiles[0].id;
    await syncOf(id, cookie, { put: [favorite(1, 1_800_000_000_000 - 1e12)] });
    const all = await syncOf(id, cookie, { put: [favorite(1, 5000), favorite(2)], keep: true });
    expect(all.map((e) => [e.id, e.savedAt])).toEqual([[2, 1_700_000_000_002], [1, 800_000_000_000]]);
  });

  it("drops damaged entries and keeps each list within its limit", async () => {
    const { account, cookie } = await newPerson("ada@example.com");
    const id = account.profiles[0].id;
    const history = Array.from({ length: 70 }, (_, i) => ({ list: "history", data: film(i + 1) }));
    const bad = [null, 5, { list: "other", data: film(1) }, { list: "favorites", data: { ...film(1), poster: "javascript:x" } }, { list: "favorites", data: film(-1) }];
    const all = await syncOf(id, cookie, { put: [...bad, ...history, { list: "favorites", data: { ...film(3), title: "a\0b\ud800", extra: "x" } }], drop: [7, { list: "x" }] });
    expect(all.filter((e) => e.list === "history")).toHaveLength(60);
    expect(all.filter((e) => e.list === "history").at(-1)!.id).toBe(11);
    expect(all.filter((e) => e.list === "favorites").map((e) => e.data)).toEqual([{ ...film(3), title: "ab\ufffd" }]);
  });

  it("keeps a title from a clock that runs ahead, but not on top for ever", async () => {
    const { account, cookie } = await newPerson("ada@example.com");
    const all = await syncOf(account.profiles[0].id, cookie, { put: [favorite(4, 9e14), { list: "watching", data: { title: film(5, 9e14), episode: null, time: 60, duration: 600 } }] });
    expect(all.map((e) => e.id).sort()).toEqual([4, 5]);
    expect(all.every((e) => e.savedAt <= Date.now())).toBe(true);
  });

  it("holds at most eight profiles, also when asked at once, and never none", async () => {
    const { account, cookie } = await newPerson("ada@example.com");
    expect(await code(await removeProfile(request({}, { cookie, method: "DELETE" }), at(account.profiles[0].id)))).toEqual([409, "last"]);
    const made = await Promise.all(Array.from({ length: 9 }, (_, i) => addProfile(request({ name: `P${i}`, avatar: "star" }, { cookie }))));
    expect(made.filter((r) => r.status === 201)).toHaveLength(7);
    expect((await removeProfile(request({}, { cookie, method: "DELETE" }), at(account.profiles[0].id))).status).toBe(200);
    expect(((await (await me(get(cookie))).json()) as Account).profiles).toHaveLength(7);
  });

  it("changes the password only with the present one, and ends every other session", async () => {
    const { cookie } = await newPerson("ada@example.com");
    const other = cookieOf(await login(request({ email: "ada@example.com", password: PASSWORD })));
    expect(await code(await password(request({ current: "not this one", password: "another long one" }, { cookie })))).toEqual([401, "wrong"]);
    const changed = await password(request({ current: PASSWORD, password: "another long one" }, { cookie }));
    expect(changed.status).toBe(200);
    expect((await me(get(other))).status).toBe(401);
    expect((await me(get(cookie))).status).toBe(401);
    expect((await me(get(cookieOf(changed)))).status).toBe(200);
    expect((await login(request({ email: "ada@example.com", password: PASSWORD }))).status).toBe(401);
    expect((await login(request({ email: "ada@example.com", password: "another long one" }))).status).toBe(200);
  });

  it("can be downloaded, and is all gone when the account is deleted", async () => {
    const { account, cookie } = await newPerson("ada@example.com");
    await syncOf(account.profiles[0].id, cookie, { put: [favorite(1)] });
    const file = await download(get(cookie));
    expect(file.headers.get("content-disposition")).toContain("attachment");
    const text = await file.text();
    expect(JSON.parse(text)).toMatchObject({ email: "ada@example.com", profiles: [{ name: "Ada", favorites: [{ title: "Film 1" }], history: [] }] });
    expect(text).not.toMatch(/scrypt|password/);
    expect(await code(await remove(request({ password: "not this one" }, { cookie })))).toEqual([401, "wrong"]);
    expect((await remove(request({ password: PASSWORD }, { cookie }))).status).toBe(200);
    for (const table of ["users", "sessions", "profiles", "entries"]) expect((await db().query(`SELECT 1 FROM ${table}`)).rowCount).toBe(0);
  });
});

const follow = (id: number, seen = "2026-12-20") => ({ list: "follows", data: { title: { ...film(id), type: "tv" }, seen } });

describe("followed series", () => {
  it("are kept per profile, seen by nobody else, and leave with the account", async () => {
    const ada = await newPerson("ada@example.com");
    const bo = await newPerson("bo@example.com");
    const own = ada.account.profiles[0].id;
    await syncOf(own, ada.cookie, { put: [follow(1), favorite(2)] });
    await syncOf(bo.account.profiles[0].id, bo.cookie, { put: [follow(3)] });
    expect((await syncOf(own, ada.cookie, {})).map((e) => `${e.list} ${e.id}`).sort()).toEqual(["favorites 2", "follows 1"]);
    expect((await syncOf(bo.account.profiles[0].id, bo.cookie, {})).map((e) => e.id)).toEqual([3]);
    expect(await code(await sync(request({ drop: [{ list: "follows", type: "tv", id: 1 }] }, { cookie: bo.cookie }), at(own)))).toEqual([404, "missing"]);
    const second = await (await addProfile(request({ name: "Second", avatar: "star" }, { cookie: ada.cookie }))).json();
    expect(await syncOf(second.id, ada.cookie, {})).toEqual([]);
    expect(await (await download(get(ada.cookie))).json()).toMatchObject({ profiles: [{ follows: [{ title: { id: 1 }, seen: "2026-12-20" }] }, { follows: [] }] });
    await remove(request({ password: PASSWORD }, { cookie: ada.cookie }));
    expect((await db().query("SELECT title_id FROM follows")).rows).toEqual([{ title_id: 3 }]);
  });

  it("remember the day in every browser, take no films, and stop at the limit", async () => {
    const { account, cookie } = await newPerson("ada@example.com");
    const id = account.profiles[0].id;
    await syncOf(id, cookie, { put: [follow(1)] });
    expect(await syncOf(id, cookie, { put: [follow(1, "2026-12-28")] })).toMatchObject([{ data: { seen: "2026-12-28" } }]);
    expect(await syncOf(id, cookie, { put: [{ list: "follows", data: { title: film(9), seen: "2026-12-28" } }, follow(8, "never")] })).toHaveLength(1);
    expect(await syncOf(id, cookie, { drop: [{ list: "follows", type: "tv", id: 1 }] })).toEqual([]);
    expect(await syncOf(id, cookie, { put: Array.from({ length: 60 }, (_, i) => follow(i + 1)) })).toHaveLength(50);
  });
});

describe("a forgotten password", () => {
  const NEW = "a brand new password";
  /** Asks for a link, and gives what the terminal of the site under development shows. */
  async function ask(email: string, more: Options & { lang?: string } = {}) {
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    const response = await forgot(request({ email, lang: more.lang ?? "en" }, more));
    await Promise.all(work.splice(0));
    const text = log.mock.calls.flat().join("\n");
    log.mockRestore();
    return { response, text, token: /#([\w-]{43})$/.exec(text)?.[1] ?? "" };
  }

  it("is asked for in Arabic with a link to the Arabic page", async () => {
    vi.stubEnv("SITE_URL", "https://movies.example/");
    await newPerson("ada@example.com");
    const { text, token } = await ask("ada@example.com", { lang: "ar" });
    expect(text).toContain(`https://movies.example/ar/reset#${token}`);
  });

  it("is replaced through a link that works once, and every session ends", async () => {
    vi.stubEnv("SITE_URL", "https://movies.example/");
    const { cookie } = await newPerson("ada@example.com");
    const { response, text, token } = await ask(" ADA@example.com", { lang: "ar" });
    expect([response.status, await response.json()]).toEqual([200, {}]);
    // The address comes from the settings, never from the request.
    expect(text).toContain(`https://movies.example/ar/reset#${token}`);
    expect(text).not.toContain(HOST);
    expect((await db().query("SELECT encode(token_hash, 'hex') AS hash FROM password_resets")).rows[0].hash).not.toBe(token);
    expect(await code(await reset(request({ token, password: "short" })))).toEqual([400, "password"]);
    const done = await reset(request({ token, password: NEW }));
    expect(done.status).toBe(200);
    expect(done.headers.get("set-cookie")).toMatch(/Max-Age=0/);
    expect((await me(get(cookie))).status).toBe(401);
    expect(await code(await reset(request({ token, password: "yet another password" })))).toEqual([410, "link"]);
    expect((await login(request({ email: "ada@example.com", password: PASSWORD }))).status).toBe(401);
    expect((await login(request({ email: "ada@example.com", password: NEW }))).status).toBe(200);
  });

  it("answers alike when no account has the address, and makes nothing", async () => {
    await newPerson("ada@example.com");
    const known = await ask("ada@example.com");
    const unknown = await ask("nobody@example.com");
    expect([unknown.response.status, await unknown.response.text()]).toEqual([known.response.status, await known.response.text()]);
    expect(unknown.text).toBe("");
    expect((await db().query("SELECT 1 FROM password_resets")).rowCount).toBe(1);
    expect(await code((await ask("not an address")).response)).toEqual([400, "email"]);
  });

  it("does not come from an old, replaced, invented or doubly used link", async () => {
    await newPerson("ada@example.com");
    const first = (await ask("ada@example.com")).token;
    const second = (await ask("ada@example.com")).token;
    expect(await code(await reset(request({ token: first, password: NEW })))).toEqual([410, "link"]);
    for (const token of ["", "x".repeat(43), null, { a: 1 }]) expect(await code(await reset(request({ token, password: NEW })))).toEqual([410, "link"]);
    const both = await Promise.all([reset(request({ token: second, password: NEW })), reset(request({ token: second, password: NEW }))]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 410]);
    const late = (await ask("ada@example.com")).token;
    await db().query("UPDATE password_resets SET expires_at = now() - interval '1 second'");
    expect(await code(await reset(request({ token: late, password: NEW })))).toEqual([410, "link"]);
  });

  it("cannot be asked for without end, also for an address without an account", async () => {
    await newPerson("ada@example.com");
    for (const email of ["ada@example.com", "nobody@example.com"]) {
      const answers = [];
      for (let i = 0; i < 4; i++) answers.push((await ask(email, { address: `198.51.100.${i}` })).response.status);
      expect(answers).toEqual([200, 200, 200, 429]);
    }
    await db().query("INSERT INTO attempts (key) SELECT sha256('reset-address:192.0.2.7') FROM generate_series(1, 10)");
    expect((await ask("bo@example.com", { address: "192.0.2.7" })).response.status).toBe(429);
    await db().query("INSERT INTO attempts (key) SELECT sha256('reset-use:192.0.2.7') FROM generate_series(1, 20)");
    expect(await code(await reset(request({ token: "x".repeat(43), password: NEW }, { address: "192.0.2.7" })))).toEqual([429, "limit"]);
  });

  it("is not offered by a public site that cannot send it, and a failure tells nothing", async () => {
    await newPerson("ada@example.com");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("NODE_ENV", "production");
    expect(await code((await ask("ada@example.com")).response)).toEqual([503, "no-mail"]);
    vi.stubEnv("SMTP_HOST", "127.0.0.1");
    vi.stubEnv("SMTP_PORT", "1");
    vi.stubEnv("MAIL_FROM", "site@example.com");
    vi.stubEnv("SITE_URL", "");
    expect(await code((await ask("ada@example.com")).response)).toEqual([503, "no-mail"]);
    vi.stubEnv("SITE_URL", "https://movies.example");
    const failed = await ask("ada@example.com");
    expect([failed.response.status, failed.text]).toEqual([200, ""]);
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/ada@|#/);
  });

  it("goes out as a mail when there is a server for it", async () => {
    await newPerson("ada@example.com");
    // A mail server of the test's own, on this computer only.
    let mail = "";
    const server = createServer((socket) => {
      let data = false;
      socket.write("220 test\r\n");
      socket.on("data", (part) => {
        for (const line of part.toString().split("\r\n").filter(Boolean)) {
          if (data) { mail += `${line}\n`; if (line === ".") { data = false; socket.write("250 ok\r\n"); } }
          else if (line.startsWith("DATA")) { data = true; socket.write("354 go on\r\n"); }
          else socket.write(line.startsWith("QUIT") ? "221 bye\r\n" : "250 ok\r\n");
        }
      });
      socket.on("error", () => {});
    });
    await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
    vi.stubEnv("SMTP_HOST", "127.0.0.1");
    vi.stubEnv("SMTP_PORT", String((server.address() as AddressInfo).port));
    vi.stubEnv("MAIL_FROM", "MOVhous <site@example.com>");
    vi.stubEnv("SITE_URL", "https://movies.example");
    const { text } = await ask("ada@example.com");
    server.close();
    expect(text).toBe("");
    expect(mail).toMatch(/^To: ada@example\.com$/m);
    expect(mail).toMatch(/^Subject: Choose a new password for MOVhous$/m);
    expect(mail.replace(/=\n/g, "").replace(/=3D/g, "=")).toMatch(/https:\/\/movies\.example\/en\/reset#[\w-]{43}/);
  });
});
