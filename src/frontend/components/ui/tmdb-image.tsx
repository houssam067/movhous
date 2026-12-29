"use client";

import Image from "next/image";
import { useCallback, useState, type ReactNode } from "react";
import { imageSrc, type ImageKind } from "@/shared/lib/tmdb-image";

interface Props {
  kind: ImageKind;
  path: string | null;
  alt: string;
  sizes: string;
  preload?: boolean;
  className?: string;
  /** Shown when TMDB has no image or the image fails to load. */
  fallback: ReactNode;
}

/** Fills its positioned parent. */
export function TmdbImage({ kind, path, alt, sizes, preload, className = "", fallback }: Props) {
  const [failedPath, setFailedPath] = useState<string | null>(null);
  // Marked from code, not in the HTML: a picture is only hidden while a script is there to show it again.
  // The most important picture of a page is never held back.
  const start = useCallback((img: HTMLImageElement | null) => {
    if (img && !img.complete && !preload) img.dataset.loading = "";
  }, [preload]);
  if (!path || failedPath === path) return fallback;
  return (
    <Image
      ref={start}
      key={path}
      src={imageSrc(kind, path)}
      alt={alt}
      fill
      sizes={sizes}
      preload={preload}
      className={`object-cover ${className}`}
      onLoad={(event) => delete event.currentTarget.dataset.loading}
      onError={() => setFailedPath(path)}
    />
  );
}
