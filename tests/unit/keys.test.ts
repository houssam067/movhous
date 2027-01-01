import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { appPassword, isGoogleId } from "../../scripts/keys.mjs";

const sendMail = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/backend/mail", () => ({ mailReady: () => true, sendMail }));

describe("what the owner types", () => {
  it("accepts an app password the way Google shows it", () => {
    expect(appPassword("abcd efgh ijkl mnop")).toBe("abcdefghijklmnop");
    expect(appPassword("my normal password 1")).toBeNull();
  });
  it("knows a client ID", () => {
    expect(isGoogleId("123-abc.apps.googleusercontent.com")).toBe(true);
    expect(isGoogleId("GOCSPX-abc")).toBe(false);
  });
});

describe("error alerts", () => {
  beforeEach(() => { vi.resetModules(); sendMail.mockClear(); vi.stubEnv("ALERT_EMAIL", "owner@example.com"); });
  afterEach(() => vi.unstubAllEnvs());

  it("tells the same problem once an hour", async () => {
    const { alertOwner } = await import("@/backend/alert");
    await alertOwner("/a", "X", 0);
    await alertOwner("/a", "X", 1000);
    expect(sendMail).toHaveBeenCalledTimes(1);
    await alertOwner("/a", "X", 3_600_000);
    expect(sendMail).toHaveBeenCalledTimes(2);
  });
  it("sends no more than ten in an hour, and nothing for a closed page or without an address", async () => {
    const { alertOwner } = await import("@/backend/alert");
    await alertOwner("/a", "AbortError", 0);
    expect(sendMail).not.toHaveBeenCalled();
    for (let i = 0; i < 30; i++) await alertOwner(`/${i}`, "X", 0);
    expect(sendMail).toHaveBeenCalledTimes(10);
    vi.stubEnv("ALERT_EMAIL", "");
    await alertOwner("/late", "X", 9_000_000);
    expect(sendMail).toHaveBeenCalledTimes(10);
  });
  it("leaves out the message, which may be personal", async () => {
    const { kindOf } = await import("@/backend/alert");
    expect(kindOf(new TypeError("ada@example.com"))).toBe("TypeError");
    expect(kindOf({ code: "ECONNREFUSED", message: "secret" })).toBe("ECONNREFUSED");
  });
});
