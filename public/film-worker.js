/**
 * Wikimedia sends the ETag of a video without the quotes it must have. Chrome repeats that tag when it asks for
 * another part of a film it began to cache, and Wikimedia then answers with the whole film: playing and seeking hang.
 * This worker asks for the same part without Chrome's cache in between. It stores nothing and touches no other request.
 */
const HOST = "https://upload.wikimedia.org/";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
// A page loaded with Ctrl+Shift+R starts without its worker, and asks for it here.
self.addEventListener("message", (event) => event.data === "claim" && event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const range = request.headers.get("range");
  if (!range || !request.url.startsWith(HOST)) return;
  event.respondWith(fetch(request.url, { headers: { Range: range }, mode: "cors", credentials: "omit", cache: "no-store", signal: request.signal }));
});
