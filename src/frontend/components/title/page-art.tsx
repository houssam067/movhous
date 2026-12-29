"use client";

import { getImageProps } from "next/image";
import { useState } from "react";
import { imageSrc } from "@/shared/lib/tmdb-image";

/** The picture a title's page opens with: the wide one, or on phones the tall one without lettering when there is one. */
export function PageArt({ wide, tall, className = "" }: { wide: string | null; tall: string | null; className?: string }) {
  const [failed, setFailed] = useState(false);
  const check = (img: HTMLImageElement | null) => {
    if (img?.complete && !img.naturalWidth && img.currentSrc) setFailed(true);
  };
  if (!wide || failed) return <div className="curtain absolute inset-0 opacity-40" />;
  const { props } = getImageProps({ alt: "", fill: true, sizes: "max(100vw, 110svh)", src: imageSrc("backdrop", wide) });
  const phone = tall ? getImageProps({ alt: "", fill: true, sizes: "100vw", src: imageSrc("poster", tall) }).props : null;
  return (
    <picture>
      {phone && <source media="(max-width: 767px)" srcSet={phone.srcSet} sizes="100vw" />}
      <img {...props} ref={check} onError={() => setFailed(true)} alt="" loading="eager" fetchPriority="high" className={`object-cover ${className}`} />
    </picture>
  );
}
