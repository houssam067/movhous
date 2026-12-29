import { Suspense, type CSSProperties } from "react";
import { toneColor } from "@/shared/lib/tone";
import { getTones } from "@/backend/tmdb/tones";

interface Props { poster: string | null; backdrop: string | null; className?: string }

async function Light({ poster, backdrop, className = "" }: Props) {
  const [main, second = main] = await getTones(poster, backdrop);
  if (!main) return null;
  return <div aria-hidden="true" data-testid="poster-light" className={`poster-light ${className}`} style={{ "--tone": toneColor(main), "--tone-2": toneColor(second) } as CSSProperties} />;
}

/** Light in the colours of a title's own artwork, behind its page. The page does not wait for it. */
export function PosterLight(props: Props) {
  return <Suspense fallback={null}><Light {...props} /></Suspense>;
}
