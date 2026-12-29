import { describe, expect, it } from "vitest";
import { addProfile, cleanName, FIRST, NO_PROFILES, parseProfiles, PROFILE_LIMIT, profileKey, removeProfile, switchProfile } from "@/shared/lib/profiles";

const two = addProfile(addProfile(NO_PROFILES, "Ada", "reel", "a1"), "Bo", "mask", "b2");

describe("profiles", () => {
  it("gives the first profile the lists that were already there, and each further one its own", () => {
    expect(two).toEqual({ active: "b2", list: [{ id: FIRST, name: "Ada", avatar: "reel" }, { id: "b2", name: "Bo", avatar: "mask" }] });
    expect(profileKey("rideau:library:v1", FIRST)).toBe("rideau:library:v1");
    expect(profileKey("rideau:library:v1", "b2")).toBe("rideau:library:v1:b2");
  });

  it("tidies names and refuses empty ones", () => {
    expect(cleanName("  Ada   Lovelace ")).toBe("Ada Lovelace");
    expect(cleanName("a".repeat(50))).toHaveLength(20);
    expect(addProfile(two, "   ", "star", "c3")).toBe(two);
  });

  it("stops at the limit", () => {
    let all = NO_PROFILES;
    for (let i = 0; i < PROFILE_LIMIT + 3; i++) all = addProfile(all, `P${i}`, "star", `id${i}`);
    expect(all.list).toHaveLength(PROFILE_LIMIT);
  });

  it("switches only to a profile that exists, and moves on when the one in use is deleted", () => {
    expect(switchProfile(two, FIRST).active).toBe(FIRST);
    expect(switchProfile(two, "nobody")).toBe(two);
    expect(removeProfile(two, "b2")).toEqual({ active: FIRST, list: [two.list[0]] });
    expect(removeProfile(two, FIRST).active).toBe("b2");
    expect(removeProfile(removeProfile(two, FIRST), "b2")).toBe(NO_PROFILES);
  });

  it("drops damaged data", () => {
    expect(parseProfiles(null)).toBe(NO_PROFILES);
    expect(parseProfiles("{")).toBe(NO_PROFILES);
    expect(parseProfiles('{"list":5}')).toBe(NO_PROFILES);
    const raw = { active: "gone", list: [two.list[0], two.list[0], { id: "../x", name: "Bad", avatar: "star" }, { id: "c", name: "C", avatar: "photo" }, { id: "d", name: " ", avatar: "star" }] };
    expect(parseProfiles(JSON.stringify(raw))).toEqual({ active: FIRST, list: [two.list[0]] });
  });
});
