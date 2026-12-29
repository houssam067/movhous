"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/frontend/components/ui/icons";
import { Poster } from "@/frontend/components/ui/poster";
import { PosterSkeleton, Skeleton } from "@/frontend/components/ui/skeleton";
import { SheetGrip } from "@/frontend/components/ui/sheet";
import { Toaster } from "@/frontend/components/ui/toaster";
import { PHONE, useSheetDrag } from "@/frontend/hooks/use-sheet-drag";
import { useI18n } from "@/frontend/i18n/provider";
import { cssEase, prefersReducedMotion, TIME } from "@/frontend/lib/motion";
import { originBox, originOf } from "@/frontend/lib/window-origin";
import { ModalContext } from "./modal-context";
import { POSTER_SIZES } from "./title-card";

const CLOSE_MS = 260;

/** The window drawn exactly over a poster: the same width, and cut to the same height. */
function overPoster(panel: DOMRect, poster: DOMRect): Keyframe {
  const scale = poster.width / panel.width;
  // A window that was scrolled shrinks from the part that is in view.
  const top = Math.max(0, -panel.top);
  const bottom = Math.max(0, panel.height - top - poster.height / scale);
  return {
    transform: `translate(${poster.left - panel.left}px, ${poster.top - panel.top - top * scale}px) scale(${scale})`,
    clipPath: `inset(${top}px 0 ${bottom}px 0 round ${6 / scale}px)`,
  };
}
/** Without a poster to grow out of, it comes from the bottom edge on phones and rises a little elsewhere. */
const away = (y: string, scale: number): Keyframe => (window.matchMedia(PHONE).matches ? { transform: `translateY(${window.innerHeight}px)`, opacity: 1 } : { transform: `translateY(${y}) scale(${scale})`, opacity: 0 });
const OPEN: Keyframe = { transform: "none", clipPath: "inset(0 0 0 0 round 12px)" };

/** Next.js keeps the last window in memory after moving on, so it is only drawn at its own address. */
export function TitleModal({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return /^\/\w+\/(movie|tv)\/[^/]+$/.test(pathname) ? <Window path={pathname}>{children}</Window> : null;
}

function Window({ path, children }: { path: string; children: ReactNode }) {
  const { t } = useI18n();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [closing, setClosing] = useState(false);
  /** The poster that opened this window. */
  const [origin] = useState(() => originOf(path));
  const firstPath = useRef(path);

  // The window grows out of that poster. Without one it rises a little.
  useLayoutEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    const el = panel.current;
    if (!el || prefersReducedMotion()) return;
    const poster = origin && originBox(origin.element);
    const from = poster ? overPoster(el.getBoundingClientRect(), poster) : away("2.5rem", 0.97);
    const opening = el.animate([{ transformOrigin: poster ? "0 0" : "50% 0", ...from }, { transformOrigin: poster ? "0 0" : "50% 0", ...(poster ? OPEN : { transform: "none", opacity: 1 }) }], { duration: TIME.window, easing: cssEase("settle") });
    return () => opening.cancel();
  }, [origin]);

  // Another title starts at the top. The braces matter: recent browsers return a promise from scrollTo, and an effect may only return a function.
  useEffect(() => {
    dialog.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [path]);

  const close = useCallback(() => setClosing(true), []);
  useSheetDrag(dialog, panel, close);
  useEffect(() => {
    if (!closing) return;
    const el = panel.current;
    let left = false;
    const leave = () => {
      if (!left) router.back();
      left = true;
    };
    if (el && !prefersReducedMotion()) {
      // It may still be opening. It leaves from where it is, but its place is measured at rest.
      const { transform, clipPath } = getComputedStyle(el);
      const now: Keyframe = { transform, clipPath: clipPath === "none" ? OPEN.clipPath : clipPath };
      el.getAnimations().forEach((animation) => animation.cancel());
      // Back into the poster, if it is still on screen and still the same title.
      const poster = origin && firstPath.current === path && originBox(origin.element);
      const frames = poster
        ? [{ transformOrigin: "0 0", ...now, opacity: 1 }, { opacity: 1, offset: 0.6 }, { transformOrigin: "0 0", ...overPoster(el.getBoundingClientRect(), poster), opacity: 0 }]
        : [{ transform: "none", opacity: 1 }, away("1.5rem", 0.98)];
      // The window leaves when the movement has been seen, not when a clock says so: a busy browser starts it late.
      el.animate(frames, { duration: CLOSE_MS, easing: cssEase("settle"), fill: "forwards" }).finished.then(leave, () => {});
    } else leave();
    // Animations wait in a tab that is out of sight. Closing does not.
    const timer = setTimeout(leave, CLOSE_MS * 5);
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [closing, router, origin, path]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="modal-title"
      data-closing={closing || undefined}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => event.target === event.currentTarget && close()}
      className="title-window m-0 size-full max-h-none max-w-none overflow-y-auto overscroll-contain bg-transparent sm:px-6 sm:py-10"
    >
      <div
        ref={panel}
        className="relative mx-auto min-h-[calc(100%-0.75rem)] max-w-5xl overflow-hidden bg-pit shadow-2xl max-sm:mt-3 max-sm:rounded-t-panel max-sm:pb-[env(safe-area-inset-bottom)] sm:min-h-0 sm:rounded-panel"
      >
        {/* Stays in reach while the window scrolls. */}
        <div className="sticky top-0 z-30 h-0">
          <SheetGrip className="absolute inset-x-0 top-2 bg-white/80! shadow-[0_0_0_1px_rgb(0_0_0/0.3)]" />
          <button type="button" aria-label={t.common.close} onClick={close} data-turn className="lights-down icon-button absolute end-3 top-3 inline-flex size-11 items-center justify-center rounded-full bg-ink/85 transition-colors hover:bg-raise">
            <Icon name="close" className="size-6" />
          </button>
        </div>
        {origin && (
          <div aria-hidden="true" className="window-ghost pointer-events-none absolute inset-x-0 top-0 z-20">
            <Poster path={origin.poster} title="" sizes={POSTER_SIZES} preload />
          </div>
        )}
        <ModalContext value={true}>{children}</ModalContext>
      </div>
      {/* The page's own notifications are behind the window, so it brings its own. */}
      <Toaster />
    </dialog>
  );
}

export function ModalSkeleton() {
  const { t } = useI18n();
  return (
    <div role="status" className="beam">
      <h2 id="modal-title" className="sr-only">{t.common.loading}</h2>
      <div className="flex min-h-[min(34rem,70vh)] flex-col justify-end bg-linear-to-t from-pit to-raise">
        <div className="flex items-end gap-7 px-5 pb-6 pt-48 sm:px-10 short:pt-24">
          <div className="hidden w-40 shrink-0 md:block short:w-28"><PosterSkeleton /></div>
          <div className="min-w-0 flex-1">
            <Skeleton className="h-10 w-3/4 lg:h-14" />
            <Skeleton className="mt-4 h-5 w-1/2" />
            <div className="mt-5 flex flex-wrap gap-2.5 sm:gap-3"><Skeleton className="h-11 w-full sm:w-40" /><Skeleton className="h-11 flex-1 sm:max-w-28" /><Skeleton className="h-11 flex-1 sm:max-w-28" /></div>
          </div>
        </div>
      </div>
      <div className="px-5 pb-12 pt-3 sm:px-10"><Skeleton className="h-36 md:w-3/5" /></div>
    </div>
  );
}
