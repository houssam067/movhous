import { join } from "node:path";
import { expect, it } from "vitest";
import { backupFolder, isDue, timeOf, tooMany } from "../../scripts/backup.mjs";

const names = Array.from({ length: 16 }, (_, i) => `movhous-2026-12-${String(i + 1).padStart(2, "0")}T08-30-00-000Z.dump`);

it("keeps the fourteen newest copies", () => {
  expect(tooMany(names).sort()).toEqual(names.slice(0, 2));
  expect(tooMany(names.slice(0, 14))).toEqual([]);
});

it("wants a new copy when the last one is more than a day old", () => {
  expect(timeOf(names[0])).toBe(Date.parse("2026-12-01T08:30:00.000Z"));
  expect(isDue([])).toBe(true);
  expect(isDue(names, Date.parse("2026-12-17T08:29:00Z"))).toBe(false);
  expect(isDue(names, Date.parse("2026-12-17T08:31:00Z"))).toBe(true);
});

it("keeps copies in the local app data, or where it is told", () => {
  expect(backupFolder({ LOCALAPPDATA: join("C:", "local") } as unknown as NodeJS.ProcessEnv)).toBe(join("C:", "local", "MOVhous", "backups"));
  expect(backupFolder({ RIDEAU_BACKUP_DIR: "copies", LOCALAPPDATA: "x" } as unknown as NodeJS.ProcessEnv)).toMatch(/copies$/);
});
