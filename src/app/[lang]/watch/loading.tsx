"use client";

import { useParams } from "next/navigation";
import { Scene } from "@/frontend/components/motion/scene";
import { stageFrame, StageCover } from "@/frontend/components/player/stage-cover";
import { watchAside, watchDetails, watchGrid, watchStage } from "@/frontend/components/player/watch-grid";
import { PosterSkeleton, Skeleton } from "@/frontend/components/ui/skeleton";
import { useI18n } from "@/frontend/i18n/provider";
import { isMediaType, parseId } from "@/shared/lib/paths";

/** The same stage as the player's, so the artwork travels to it at once and nothing changes when the page arrives. */
export default function Loading() {
  const { t } = useI18n();
  const { type = "", id = "" } = useParams<{ type?: string; id?: string }>();
  const stage = <div className={`stage ${stageFrame} ${watchStage}`}><StageCover label={t.film.loading} /></div>;
  const number = parseId(id);
  return (
    <div className="min-h-svh pb-20">
      <div className={watchGrid}>
        <div className="min-w-0">
          {isMediaType(type) && number ? <Scene type={type} id={number}>{stage}</Scene> : stage}
          {type === "tv" && <Skeleton className="mt-4 h-17 w-full" />}
        </div>
        <div aria-hidden="true" className={watchAside}>
          {type === "tv" && <Skeleton className="mb-5 h-[38rem] w-full" />}
          <Skeleton className="h-11 w-56" />
          <Skeleton className="mt-5 h-32 w-full" />
        </div>
        <div aria-hidden="true" className={`${watchDetails} grid gap-8 sm:grid-cols-[10rem_1fr]`}>
          <div className="hidden sm:block"><PosterSkeleton /></div>
          <div><Skeleton className="h-10 w-2/3 max-w-lg" /><Skeleton className="mt-5 h-5 w-1/2 max-w-sm" /><Skeleton className="mt-5 h-20 w-full max-w-[70ch]" /></div>
        </div>
      </div>
    </div>
  );
}
