import { ViewTransition, type ReactNode } from "react";
import type { MediaType } from "@/shared/types/title";

/**
 * The artwork of one title. When a page with this scene gives way to another one that has it too, such as the
 * details and the Trailer Theater, the picture travels from the old place to the new one.
 * A page may hold one scene per title.
 */
export function Scene({ type, id, children }: { type: MediaType; id: number; children: ReactNode }) {
  return <ViewTransition name={`scene-${type}-${id}`} share="scene" default="none">{children}</ViewTransition>;
}

/** Content that is replaced in place: another mood, filter, tab or page of results. `id` changes with it. */
export function Swap({ name, id, children }: { name: string; id: string; children: ReactNode }) {
  return <ViewTransition key={id} name={`swap-${name}`} share="swap" default="none">{children}</ViewTransition>;
}
