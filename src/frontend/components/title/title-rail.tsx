"use client";

import { useRef } from "react";
import { Rail } from "@/frontend/components/ui/rail";
import { railItem, wideItem } from "@/frontend/components/ui/skeleton";
import { useNearViewport } from "@/frontend/hooks/use-near-viewport";
import type { CardTitle } from "@/shared/lib/card";
import type { EpisodeRef } from "@/shared/lib/playback";
import { TitleCard } from "./title-card";

/** Enough cards to fill a wide screen before the rail is reached. */
const FIRST_CARDS = 8;

export function TitleRail({ title, text, href, wide, titles }: { title: string; /** Wide photos with the names under them. */ wide?: boolean; text?: string; href?: string; titles: (CardTitle & { note?: string; at?: EpisodeRef })[] }) {
  const ref = useRef<HTMLDivElement>(null);
  // A homepage has hundreds of cards. The far ones are only built when their rail comes near.
  const near = useNearViewport(ref);
  return (
    <div ref={ref}>
      <Rail title={title} text={text} href={href}>
        {(near ? titles : titles.slice(0, FIRST_CARDS)).map(({ note, at, ...item }) => (
          <li key={`${item.type}-${item.id}`} className={wide ? wideItem : railItem}><TitleCard title={item} note={note} at={at} plain={!wide} brief={wide} wide={wide} /></li>
        ))}
      </Rail>
    </div>
  );
}
