import { expect, it } from "vitest";
import { freePort, isSiteProcess } from "../../scripts/windows.mjs";

const ROOT = "C:\\Users\\me\\1 - Current\\MOVhous";

it("knows the site by its folder, and no other program", () => {
  expect(isSiteProcess(`"node" "${ROOT}\\node_modules\\.bin\\\\..\\next\\dist\\bin\\next" dev -p 3002`, ROOT)).toBe(true);
  expect(isSiteProcess(`node.exe "${ROOT.toLowerCase().replaceAll("\\", "/")}/node_modules/next/dist/server/lib/start-server.js"`, ROOT)).toBe(true);
  for (const other of ["node app.js", null, `node "${ROOT}\\scripts\\db.mjs" up`, `node "${ROOT}-backup\\node_modules\\next\\dist\\bin\\next" dev`, 'node "C:\\other\\node_modules\\next\\dist\\bin\\next" dev', `node "${ROOT}\\node_modules\\vitest\\vitest.mjs"`]) {
    expect(isSiteProcess(other as string, ROOT)).toBe(false);
  }
});

it("takes the first port that no program uses", async () => {
  const find = (...taken: number[]) => freePort([3000, 3002], async (p: number) => taken.includes(p));
  expect(await find()).toBe(3000);
  expect(await find(3000)).toBe(3002);
  expect(await find(3000, 3002)).toBeNull();
});
