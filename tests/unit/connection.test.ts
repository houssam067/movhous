import { describe, expect, it } from "vitest";
import { median, nextConnection, speedOf } from "@/frontend/lib/connection";

describe("connection", () => {
  it("takes the middle answer", () => {
    expect(median([900, 40, 50])).toBe(50);
    expect(median([40, 50])).toBe(45);
    expect(median([])).toBeNull();
  });
  it("names fast and ok", () => {
    expect(nextConnection(null, [40, 45, 50], true)).toMatchObject({ state: "fast", ms: 45 });
    expect(nextConnection(null, [150, 200, 390], true).state).toBe("ok");
  });
  it("shows slow after two slow rounds in a row", () => {
    const fast = nextConnection(null, [40], true);
    const once = nextConnection(fast, [800], true);
    expect(once.state).toBe("ok");
    expect(nextConnection(once, [800], true).state).toBe("slow");
    expect(nextConnection(once, [40], true)).toMatchObject({ state: "fast", slowInARow: 0 });
  });
  it("is offline without a network or without any answer", () => {
    expect(nextConnection(null, [40], false).state).toBe("offline");
    expect(nextConnection(null, [null, null], true)).toMatchObject({ state: "offline", ms: null });
    expect(nextConnection(null, [null, 60], true).state).toBe("fast");
  });

  it("puts the needle further for a quicker answer, and at zero only without one", () => {
    expect([10, 30, 1200, 9000, null].map(speedOf)).toEqual([100, 100, 3, 3, 0]);
    expect(speedOf(60)).toBeGreaterThan(speedOf(250));
    expect(speedOf(250)).toBeGreaterThan(speedOf(600));
  });
});
