"use client";

import { TitleLink } from "@/frontend/components/title/title-link";
import * as m from "motion/react-m";
import { AnimatePresence } from "motion/react";
import { getImageProps } from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Scene } from "@/frontend/components/motion/scene";
import { SaveButton } from "@/frontend/components/title/save-button";
import { WatchFirst } from "@/frontend/components/title/watch-film";
import { button, iconButton } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { Rating } from "@/frontend/components/ui/rating";
import { pictureSkeleton, Skeleton } from "@/frontend/components/ui/skeleton";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import { useMediaQuery } from "@/frontend/hooks/use-media-query";
import { isRtl } from "@/shared/i18n/config";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import type { CardTitle } from "@/shared/lib/card";
import type { TitleLogo } from "@/shared/lib/logo";
import { EASE, TIME } from "@/frontend/lib/motion";
import { titlePath } from "@/shared/lib/paths";
import { imageSrc } from "@/shared/lib/tmdb-image";
import { LogoTitle, logoSource } from "@/frontend/components/title/logo-title";

export interface HeroSlide extends CardTitle {
  overview: string;
  backdrop: string;
  /** Artwork without lettering for tall screens. */
  tallArt: string | null;
  /** Its place among today's trending titles. */
  place: number;
  /** It has a trailer in HD. */
  hd: boolean;
  logo: TitleLogo | null;
}

const SLIDE_MS = 9000;
/** A sideways swipe of at least this many pixels changes the title. */
const SWIPE = 48;
/** The first view opens slowly: picture, shading, words, buttons, progress. Later titles follow quicker. */
const FIRST_DELAY = 350;
const NEXT_DELAY = 40;
export const heroHeight = "min-h-[min(38rem,86svh)] md:min-h-[max(34rem,88svh)] short:min-h-svh";

/** How long a title waits for its picture before it is shown anyway. */
const PICTURE_WAIT = 400;

function artOf(slide: HeroSlide, first = false) {
  // In a tall window the height decides how wide the picture has to be: 88svh of a 16:9 picture.
  const common = { alt: "", fill: true, sizes: "max(100vw, 157svh)", preload: first } as const;
  const wide = getImageProps({ ...common, src: imageSrc("backdrop", slide.backdrop) }).props;
  const tall = slide.tallArt ? getImageProps({ ...common, src: imageSrc("poster", slide.tallArt) }).props : null;
  return { wide, tall };
}

/** Loads and decodes the picture and the logo of a title, so none of that work falls into the fade. */
async function prepare(slide: HeroSlide) {
  const { wide, tall } = artOf(slide);
  const phone = tall && window.matchMedia("(max-width: 767px)").matches;
  const img = new window.Image();
  img.sizes = phone ? "100vw" : (wide.sizes ?? "");
  img.srcset = (phone ? tall : wide).srcSet ?? "";
  const pictures = [img];
  if (slide.logo) pictures.push(Object.assign(new window.Image(), logoSource(slide.logo)));
  // Artwork and HeroTitle know what to show instead of a picture that fails.
  await Promise.all(pictures.map((picture) => picture.decode().catch(() => {})));
}

function Artwork({ slide, first }: { slide: HeroSlide; first: boolean }) {
  const { wide, tall } = artOf(slide, first);
  // Without its picture the hero has a closed curtain, like every other place that misses its artwork.
  const [failed, setFailed] = useState(false);
  /** The picture may have failed before the page's scripts were there to hear it. */
  const check = (img: HTMLImageElement | null) => {
    if (img?.complete && !img.naturalWidth && img.currentSrc) setFailed(true);
  };
  if (failed) return <div className="curtain absolute inset-0 opacity-50" />;
  return (
    <div className="absolute inset-0 overflow-hidden">
    <picture>
      {tall && <source media="(max-width: 767px)" srcSet={tall.srcSet} sizes="100vw" />}
      <img {...wide} ref={check} onError={() => setFailed(true)} alt="" fetchPriority={first ? "high" : "auto"} loading={first ? "eager" : "lazy"} className="hero-drift size-full object-cover object-top md:object-[50%_10%]" />
    </picture>
    </div>
  );
}

export function Hero({ slides }: { slides: HeroSlide[] }) {
  const { lang, t } = useI18n();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)", true);
  /** A details window lies over the page. It has its own address. */
  const covered = usePathname() !== `/${lang}`;
  const [index, setIndex] = useState(0);
  const [moved, setMoved] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  /** Scrolled out of view. Nothing changes or moves up there while people read the rows. */
  const [away, setAway] = useState(false);
  const root = useRef<HTMLElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const heard = useRef(false);
  const touch = useRef({ x: 0, y: 0 });
  /** The title that was asked for last. It is shown once its picture is ready. */
  const wanted = useRef(0);

  useEffect(() => {
    if (!root.current) return;
    const observer = new IntersectionObserver(([entry]) => setAway(!entry.isIntersecting));
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  const slide = slides[index];
  const next = (index + 1) % slides.length;
  const canRotate = slides.length > 1 && !reducedMotion;
  const rotating = canRotate && !stopped;
  const paused = hovered || focused || away || covered;

  // The next picture is made ready while this one is looked at, after its own entrance.
  useEffect(() => {
    if (away || covered || next === index) return;
    const timer = setTimeout(() => prepare(slides[next]), 1500);
    return () => clearTimeout(timer);
  }, [away, covered, index, next, slides]);

  const show = async (to: number) => {
    const at = (to + slides.length) % slides.length;
    wanted.current = at;
    await Promise.race([prepare(slides[at]), new Promise((done) => setTimeout(done, PICTURE_WAIT))]);
    if (wanted.current !== at) return;
    setIndex(at);
    setMoved(true);
  };
  /** Choosing a slide by hand ends the rotation, so it never moves away from what someone picked. */
  const choose = (to: number) => {
    show(to);
    setStopped(true);
  };

  // A press on an arrow or a mark before the page's scripts were there would be lost. It left the focus on the button.
  useEffect(() => {
    const pressed = document.activeElement;
    if (pressed instanceof HTMLButtonElement && marks.current?.contains(pressed) && !pressed.matches(":focus-visible")) {
      // Unless React heard that press after all.
      const timer = setTimeout(() => !heard.current && pressed.click());
      return () => clearTimeout(timer);
    }
  }, []);

  const delay = moved ? NEXT_DELAY : FIRST_DELAY;
  const at = (ms: number) => ({ "--d": `${delay + ms}ms` }) as CSSProperties;

  return (
    <div className="relative">
    <section
      ref={root}
      aria-roledescription="carousel"
      aria-label={t.hero.label}
      className={`lights-down picture-edge relative isolate -mt-(--header) flex touch-pan-y flex-col justify-end overflow-hidden pt-24 ${heroHeight} ${stopped ? "hero-stopped" : ""} ${away ? "hero-away" : ""}`}
      onTouchStart={(e) => {
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        setStopped(true);
      }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - touch.current.x;
        const dy = e.changedTouches[0].clientY - touch.current.y;
        if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 1.5) choose(wanted.current + (dx < 0 !== isRtl(lang) ? 1 : -1));
      }}
      // A press with the mouse leaves the focus behind, which is no reason to wait.
      onFocus={(e) => setFocused(e.target.matches(":focus-visible"))}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setFocused(false)}
    >
      <div className="scene-parallax hero-art absolute inset-0 -z-10">
        <div className="hero-depth">
          <AnimatePresence initial={false}>
            <m.div
              key={`${slide.type}-${slide.id}`}
              data-scene={`${slide.type}-${slide.id}`}
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              // The old picture stays whole underneath while the new one covers it, so the page never shows through.
              exit={{ opacity: 0, transition: { delay: TIME.hero / 1000, duration: 0.01 } }}
              transition={{ duration: TIME.hero / 1000, ease: EASE.settle }}
            >
              <Scene type={slide.type} id={slide.id}><Artwork slide={slide} first={!moved && index === 0} /></Scene>
            </m.div>
          </AnimatePresence>
        </div>
      </div>
      {/* From the left for the text, from the bottom into the page. */}
      <div className="hero-shade absolute inset-0 -z-10 bg-linear-to-r rtl:bg-linear-to-l from-ink/90 via-ink/45 via-35% to-transparent to-70% max-md:hidden" />
      <div className="hero-shade absolute inset-0 -z-10 bg-linear-to-t from-ink via-ink/55 via-25% to-transparent to-60% max-md:via-ink/85 max-md:via-35% max-md:to-75%" />

      <div className="page-x page-width flex w-full flex-col gap-7 pb-8 lg:flex-row lg:items-end lg:justify-between lg:pb-12 short:flex-row short:items-end short:justify-between short:pb-8">
        <div
          role="group"
          aria-roledescription="slide"
          aria-label={fmt(t.hero.slide, { n: index + 1, total: slides.length, title: slide.title })}
          aria-live={rotating && !paused ? "off" : "polite"}
          onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          className="min-w-0 max-w-3xl"
        >
          <AnimatePresence mode="wait" initial={false}>
          <m.div key={`${slide.type}-${slide.id}`} className="relative isolate w-fit max-w-full max-md:w-full" exit={{ opacity: 0, y: -10, transition: { duration: TIME.button / 1000, ease: EASE.leave } }}>
          {/* Only behind the words, for pictures that are light there. */}
          <div aria-hidden="true" className="hero-shade word-shade absolute inset-0 -z-1" />
          <div className="logo-box hero-title hero-labelled">
            <div style={at(120)} className="rise mb-3 flex justify-self-start items-center gap-2.5 text-sm font-bold uppercase tracking-wider rtl:tracking-normal">
              <span className="trend-badge rounded-md px-2.5 py-1 text-white">{fmt(t.hero.trending, { n: slide.place })}</span>
              <span className="text-snow/85">{slide.type === "movie" ? t.common.movie : t.common.series}</span>
            </div>
            <LogoTitle title={slide.title} logo={slide.logo} delay={delay} first={!moved && index === 0} text={`line-clamp-3 pb-1 ${slide.title.length > 28 ? "text-3xl sm:text-5xl xl:text-6xl" : "text-4xl sm:text-6xl xl:text-7xl short:text-5xl"}`} />
          </div>
          <p style={at(320)} className="rise mt-5 flex items-center gap-x-4 whitespace-nowrap font-semibold">
            <span className={slide.rating === null ? "" : "inline-flex text-gold"}><Rating value={slide.rating} lang={lang} t={t} /></span>
            {slide.year && <span>{slide.year}</span>}
            {slide.hd && <span title={t.hero.hdTrailer} className="rounded border border-snow/45 px-2 py-0.5 text-xs leading-normal">HD<span className="sr-only"> ({t.hero.hdTrailer})</span></span>}
          </p>
          <p dir="auto" style={at(220)} className="rise hero-story mt-4 line-clamp-3 max-w-[58ch] text-pretty text-lg leading-normal text-snow/90 max-md:hidden short:hidden">{slide.overview}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3 max-sm:gap-2.5 max-lg:[&_a]:px-4 [&_a]:backdrop-blur-none md:[&_.icon-button]:size-13 [&_.icon-button]:p-0!">
            <span className="rise flex max-sm:basis-full max-sm:[&>*]:flex-1" style={at(430)}>
            <WatchFirst title={slide} look="play" className="md:min-h-13 md:px-7 md:text-lg" />
            </span>
            <span className="rise flex max-sm:flex-1 max-sm:[&>*]:flex-1" style={at(465)}><TitleLink href={titlePath(lang, slide)} className={button("ghost", "md:min-h-13 md:px-7 md:text-lg")} aria-label={fmt(t.actions.moreInfoOf, { title: slide.title })}><Icon name="info" />{t.actions.moreDetails}</TitleLink></span>
            <span className="rise flex" style={at(500)}><SaveButton title={slide} list="watchlist" /></span>
          </div>
          </m.div>
          </AnimatePresence>
        </div>

        {slides.length > 1 && (
          <div ref={marks} onClickCapture={() => { heard.current = true; }} className="hero-marks flex shrink-0 items-center gap-1 max-md:-ms-1 md:max-lg:-ms-2.5 short:ms-0">
            <button type="button" className={`${iconButton} max-md:hidden short:hidden`} aria-label={t.hero.previous} onClick={() => choose(wanted.current - 1)}><Icon name="left" className="size-6" /></button>
            <ol className="flex">
              {slides.map((s, i) => (
                <li key={`${s.type}-${s.id}`}>
                  <button type="button" aria-label={fmt(t.hero.goTo, { title: s.title })} aria-current={i === index ? "true" : undefined} onClick={() => choose(i)} className="group flex h-11 items-center px-1 pointer-coarse:min-w-11">
                    <span className={`hero-mark block h-1 overflow-hidden rounded-full bg-snow/35 group-hover:bg-snow/60 ${i === index ? "w-12" : "w-6 pointer-coarse:w-9"}`}>
                      {i === index && (
                        <span
                          key={rotating ? "timed" : "full"}
                          className={`block h-full origin-left rtl:origin-right bg-accent ${rotating ? "hero-progress" : ""}`}
                          style={{ "--hero-duration": `${SLIDE_MS}ms`, animationPlayState: paused ? "paused" : "running" } as CSSProperties}
                          onAnimationEnd={() => rotating && show(next)}
                        />
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            <button type="button" className={`${iconButton} max-md:hidden short:hidden`} aria-label={t.hero.next} onClick={() => choose(wanted.current + 1)}><Icon name="right" className="size-6" /></button>
            {canRotate && (
              <button type="button" className={iconButton} aria-label={stopped ? t.hero.play : t.hero.pause} onClick={() => setStopped((s) => !s)}>
                <Icon name={stopped ? "play" : "pause"} />
              </button>
            )}
            {/* Its place from the start. Without it the arrow moved aside as the page got ready, and a press on it met this button. */}
            {!canRotate && <span aria-hidden="true" className="size-11 motion-reduce:hidden" />}
          </div>
        )}
      </div>
    </section>
      <AnimatePresence>
        <m.div key={`${slide.type}-${slide.id}`} aria-hidden="true" className="absolute inset-0 -z-10 max-md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.4 }}>
          <div className="hero-glow"><TmdbImage kind="backdrop" path={slide.backdrop} alt="" sizes="12vw" fallback={null} /></div>
        </m.div>
      </AnimatePresence>
    </div>
  );
}

export function HeroSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className={`beam -mt-(--header) flex flex-col justify-end ${pictureSkeleton} ${heroHeight}`}>
      <span className="sr-only">{label}</span>
      <div className="page-x page-width flex w-full flex-col gap-5 pb-24 md:pb-12">
        <Skeleton className="h-10 w-4/5 max-w-2xl sm:h-16" />
        <Skeleton className="h-5 w-1/2 max-w-md" />
        <Skeleton className="h-20 w-full max-w-[58ch] max-md:hidden short:hidden" />
        <div className="flex gap-3"><Skeleton className="h-11 w-44 md:h-13" /><Skeleton className="h-11 w-28 md:h-13" /></div>
      </div>
    </div>
  );
}
