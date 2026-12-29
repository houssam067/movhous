import { describe, expect, it } from "vitest";
import { wayTo } from "@/frontend/lib/way";
import { GROUND, HAIR, SHIRT, SKIN } from "@/frontend/components/profiles/look-art";
import { ar } from "@/shared/i18n/ar";
import { en } from "@/shared/i18n/en";
import { DEFAULT_LOOK, LOOK_PARTS, lookId, parseLook, type LookPart } from "@/shared/lib/look";
import { isAvatar } from "@/shared/lib/profiles";

describe("an avatar of one's own", () => {
  it("fits in the column of the ready-made ones, and reads back", () => {
    const id = lookId(DEFAULT_LOOK);
    expect(id.length).toBeLessThanOrEqual(20);
    expect(parseLook(id)).toEqual(DEFAULT_LOOK);
    expect(isAvatar("star") && isAvatar(id)).toBe(true);
  });
  it("is refused when a part does not exist", () => {
    for (const bad of ["me", "me99999999", "me999999999", "me0000000000", "me00000000a", "x", null, 7]) expect(isAvatar(bad)).toBe(false);
  });
  it("has a name for every choice in both languages, and a colour for every colour", () => {
    for (const t of [en, ar]) for (const part of Object.keys(LOOK_PARTS) as LookPart[]) expect([part, new Set(t.profiles.look.options[part]).size]).toEqual([part, LOOK_PARTS[part]]);
    expect([SKIN.length, HAIR.length, SHIRT.length, GROUND.length]).toEqual([LOOK_PARTS.skin, LOOK_PARTS.hairColor, LOOK_PARTS.shirt, LOOK_PARTS.ground]);
  });
});

describe("the way a page slides", () => {
  it("follows the order of the links, then how deep a page lies", () => {
    expect(wayTo("/en/movies", "/en/calendar")).toBe(1);
    expect(wayTo("/en/calendar", "/en/movies")).toBe(-1);
    expect(wayTo("/ar/movies", "/ar")).toBe(-1);
    expect(wayTo("/en/history", "/en/my-list")).toBe(-1);
    expect(wayTo("/en/login", "/en/signup")).toBe(1);
    expect(wayTo("/en/tv/101/season/2", "/en/tv/101")).toBe(-1);
    expect(wayTo("/en/tv", "/en/tv/101")).toBe(1);
    expect(wayTo("/en/about", "/en/privacy")).toBe(1);
  });
});
