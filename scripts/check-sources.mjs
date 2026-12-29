/** Asks the real hosts whether every film and episode still answers: npm run check:sources */
import { FREE_TITLES } from "../src/shared/config/films.ts";

const PAUSE_MS = 700;
const TRIES = 4;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Two bytes, once. Only a 429 is asked again, after 4, 8 and 16 seconds or whatever the host says. */
async function status(src) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(src, { headers: { Range: "bytes=0-1", "User-Agent": "media-link-check/1.0" }, signal: AbortSignal.timeout(20_000) });
      await response.body?.cancel();
      if (response.status !== 429 || attempt === TRIES) return response.status;
      const asked = Number(response.headers.get("retry-after"));
      await wait(asked > 0 && asked <= 60 ? asked * 1000 : 2000 * 2 ** attempt);
    } catch (error) {
      return error.name;
    }
  }
}

const list = FREE_TITLES.flatMap((t) =>
  t.type === "movie" ? [[`movie ${t.id}`, t]] : Object.entries(t.seasons).flatMap(([s, episodes]) => Object.entries(episodes).map(([e, p]) => [`tv ${t.id} S${s} E${e}`, p])),
);

let bad = 0;
let busy = 0;
for (const [name, { sources }] of list) {
  // One size stands for all of them: the hosts make the others from the same upload.
  const source = sources.find((s) => s.height === 480) ?? sources[0];
  if (!source) continue;
  const answer = await status(source.src);
  // Too many requests says nothing about the film.
  if (answer === 429) busy++;
  else if (answer !== 206) bad++;
  console.log(`${answer === 206 ? "ok  " : answer === 429 ? "BUSY" : "FAIL"} ${name}: ${answer}`);
  await wait(PAUSE_MS);
}
console.log(`${list.length - bad - busy} of ${list.length} answer, ${bad} failed, ${busy} could not be checked`);
process.exitCode = bad ? 1 : 0;
