import { describe, expect, it } from "vitest";
import { toTheme } from "@/frontend/lib/theme";

describe("light and dark", () => {
  it("is dark unless light was chosen", () => {
    expect([undefined, "", "blue", "dark", "light"].map(toTheme)).toEqual(["dark", "dark", "dark", "dark", "light"]);
  });
});
