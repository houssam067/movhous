import type { Page, Route } from "@playwright/test";

const hash = (text: string) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Drawn on the spot so that tests need no network and no real artwork. */
function artwork(path: string) {
  const h = hash(path) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" preserveAspectRatio="none" viewBox="0 0 600 600">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${h} 45% 22%)"/><stop offset=".6" stop-color="hsl(${(h + 40) % 360} 60% 48%)"/><stop offset="1" stop-color="hsl(${(h + 70) % 360} 50% 18%)"/></linearGradient></defs>
    <rect width="600" height="600" fill="url(#g)"/><circle cx="${180 + (h % 260)}" cy="230" r="80" fill="hsl(${(h + 60) % 360} 80% 82%)"/>
    <path d="M0 420 150 300 260 400 420 260 600 420V600H0z" fill="hsl(${h} 45% 10%)"/></svg>`;
}

/** A tiny copy of YouTube's player API that records what the page asks of it. */
const YOUTUBE_API = `
  window.__player = { calls: [], state: 2, muted: false, time: 0 };
  window.YT = { Player: class {
    constructor(el, options) {
      this.options = options; window.__player.options = options; window.__player.fail = (code) => options.events.onError({ data: code });
      this.frame = document.createElement("iframe"); this.frame.src = "about:blank"; el.replaceWith(this.frame);
      window.__player.video = options.videoId; window.__player.time = options.playerVars.start || 0;
      setTimeout(() => options.events.onReady(), 50);
    }
    log(name, value) { window.__player.calls.push(value === undefined ? name : name + ":" + value); }
    playVideo() { this.log("play"); window.__player.state = 1; }
    pauseVideo() { this.log("pause"); window.__player.state = 2; }
    mute() { this.log("mute"); window.__player.muted = true; }
    unMute() { this.log("unmute"); window.__player.muted = false; }
    isMuted() { return window.__player.muted; }
    getPlayerState() { return window.__player.state; }
    getCurrentTime() { return window.__player.time; }
    getDuration() { return 120; }
    seekTo(t) { this.log("seek", t); window.__player.time = t; }
    cueVideoById(id, start) { this.log("cue", id); window.__player.video = id; window.__player.time = start || 0; }
    getIframe() { return this.frame; }
    destroy() { this.frame.remove(); }
  } };
  window.onYouTubeIframeAPIReady();`;

/** Two minutes of silence. A video element plays it like a film, and it needs no encoder. */
const FILM_SECONDS = 130;
const film = (() => {
  const rate = 8000;
  const data = Buffer.alloc(44 + rate * FILM_SECONDS, 128);
  data.write("RIFF", 0);
  data.writeUInt32LE(data.length - 8, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate, 28);
  data.writeUInt16LE(1, 32);
  data.writeUInt16LE(8, 34);
  data.write("data", 36);
  data.writeUInt32LE(data.length - 44, 40);
  return data;
})();

/** Answers like a real video host: in parts, which is what makes seeking possible. */
function sendFilm(route: Route) {
  const [, from, to] = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range ?? "bytes=0-") ?? [];
  const start = Number(from);
  const end = to ? Number(to) : film.length - 1;
  return route.fulfill({ status: 206, contentType: "audio/wav", headers: { "accept-ranges": "bytes", "content-range": `bytes ${start}-${end}/${film.length}` }, body: film.subarray(start, end + 1) });
}

/** Answers the outside hosts the site uses, and blocks everything else. */
export async function stubNetwork(page: Page) {
  const outside: string[] = [];
  // The visitor counter, which only Vercel itself serves.
  await page.route("**/_vercel/insights/**", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  await page.route((url) => url.hostname !== "localhost", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "image.tmdb.org") return route.fulfill({ contentType: "image/svg+xml", body: artwork(url.pathname.split("/").pop()!) });
    if (url.href === "https://www.youtube.com/iframe_api") return route.fulfill({ contentType: "text/javascript", body: YOUTUBE_API });
    if (url.hostname === "upload.wikimedia.org" || url.hostname === "archive.org") return sendFilm(route);
    outside.push(url.href);
    return route.abort();
  });
  return outside;
}
