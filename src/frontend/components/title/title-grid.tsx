import type { CardTitle } from "@/shared/lib/card";
import { posterGrid } from "@/frontend/components/ui/skeleton";
import type { EpisodeRef } from "@/shared/lib/playback";
import { TitleCard } from "./title-card";

export function TitleGrid({ titles, headingLevel }: { titles: (CardTitle & { note?: string; at?: EpisodeRef })[]; headingLevel?: 2 | 3 }) {
  return (
    <ul className={posterGrid}>
      {titles.map(({ note, at, ...title }) => (
        <li key={`${title.type}-${title.id}`}><TitleCard title={title} note={note} at={at} headingLevel={headingLevel} /></li>
      ))}
    </ul>
  );
}
