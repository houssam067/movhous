import type { VideoSource } from "@/shared/config/films";

const HOST = "https://upload.wikimedia.org/";
const WAIT_MS = 8000;

/**
 * Resolves once public/film-worker.js, which explains why it exists, stands between the page and Wikimedia.
 * Only browsers built on Chromium need it. Without it the film is tried all the same, so this never fails.
 */
export async function filmWorkerReady(sources: VideoSource[]): Promise<void> {
  if (!("userAgentData" in navigator) || !("serviceWorker" in navigator) || !sources.some((s) => s.src.startsWith(HOST))) return;
  const { serviceWorker } = navigator;
  try {
    const registration = await serviceWorker.register("/film-worker.js");
    if (!registration || serviceWorker.controller) return;
    await new Promise<void>((resolve) => {
      setTimeout(resolve, WAIT_MS);
      serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
      registration.active?.postMessage("claim");
    });
  } catch {
    // Service workers can be switched off.
  }
}
