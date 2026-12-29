"use client";

import { useState, type CSSProperties } from "react";
import { TitleReveal } from "@/frontend/components/motion/title-reveal";
import type { TitleLogo } from "@/shared/lib/logo";
import { imageSrc, tmdbImageUrl } from "@/shared/lib/tmdb-image";

/** How wide a logo of this shape gets, as in motion.css. */
const sizesOf = (root: number) => `(max-width: 767px) min(75vw, ${(42 * root).toFixed(1)}vw), (max-width: 1023px) min(55vw, ${(24 * root).toFixed(1)}vw), min(40vw, 42rem, ${(17 * root).toFixed(1)}vw)`;

export function logoSource({ path, width, height }: TitleLogo) {
  const at = (size: number) => tmdbImageUrl(imageSrc("title", path), size);
  // A drawing is sharp at any size.
  if (/\.svg$/i.test(path)) return { src: at(Infinity) };
  const small = [300, 500].filter((size) => size < width).map((size) => `${at(size)} ${size}w`);
  return { src: at(500), srcSet: [...small, `${at(Infinity)} ${width}w`].join(", "), sizes: sizesOf(Math.sqrt(width / height)) };
}

interface Props {
  title: string;
  logo: TitleLogo | null;
  delay: number;
  /** For the picture that a page opens with. */
  first?: boolean;
  level?: 1 | 2;
  id?: string;
  /** The size of the letters when there is no logo. */
  text: string;
  className?: string;
}

/** The film's own logo, or its title in our type when there is none. Every logo covers the same area, so none shouts. */
export function LogoTitle({ title, logo, delay, first = false, level = 2, id, text, className = "" }: Props) {
  const Heading = `h${level}` as "h1" | "h2";
  const [failed, setFailed] = useState(false);
  const check = (img: HTMLImageElement | null) => {
    if (img?.complete && !img.naturalWidth && img.currentSrc) setFailed(true);
  };
  if (!logo || failed) {
    return (
      <Heading id={id} dir="auto" className={`type-title ${text} ${className}`}>
        <TitleReveal text={title} delay={delay} />
      </Heading>
    );
  }
  const ratio = logo.width / logo.height;
  return (
    <Heading id={id} className={`logo-box ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- TMDB's sizes for logos are its own. */}
      <img
        {...logoSource(logo)}
        ref={check}
        alt={title}
        width={logo.width}
        height={logo.height}
        fetchPriority={first ? "high" : "auto"}
        decoding="sync"
        onError={() => setFailed(true)}
        className="hero-logo rise"
        style={{ "--ratio": ratio, "--root": Math.sqrt(ratio), "--d": `${delay}ms` } as CSSProperties}
      />
    </Heading>
  );
}
