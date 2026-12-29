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
  const { type = "", id = "", episode } = useParams<{ type?: string; id?: string; episode?: string[] }>();
  const stage = <div className={`stage ${stageFrame} ${episode ? watchStage : ""}`}><StageCover label={t.theater.loading} /></div>;
  const number = parseId(id);
  if (episode) {
    return (
      <div className="min-h-svh pb-20">
        <div className={watchGrid}>
          <div className="min-w-0">{number ? <Scene type="tv" id={number}>{stage}</Scene> : stage}</div>
          <div aria-hidden="true" className={watchAside}><Skeleton className="h-[38rem] w-full" /></div>
          <div aria-hidden="true" className={watchDetails}><Skeleton className="h-10 w-2/3 max-w-lg" /><Skeleton className="mt-5 h-5 w-1/2 max-w-sm" /><Skeleton className="mt-5 h-20 w-full max-w-[70ch]" /></div>
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-svh pb-20">
      {isMediaType(type) && number ? <Scene type={type} id={number}>{stage}</Scene> : stage}
      <div aria-hidden="true" className="mx-auto mt-4 flex w-[min(100%-clamp(2rem,8vw,8rem),80svh*16/9)] items-center justify-between gap-6">
        <Skeleton className="h-5 w-56" /><Skeleton className="h-11 w-36" />
      </div>
      <div aria-hidden="true" className="page-x page-width mt-10 grid gap-8 sm:grid-cols-[10rem_1fr] lg:mt-12">
        <div className="hidden sm:block"><PosterSkeleton /></div>
        <div><Skeleton className="h-10 w-2/3 max-w-lg" /><Skeleton className="mt-5 h-5 w-1/2 max-w-sm" /><Skeleton className="mt-5 h-20 w-full max-w-[70ch]" /></div>
      </div>
    </div>
  );
}
