import type { ReactNode } from "react";
import { StageArt } from "./stage-art";

/** Empty, error and set-up states: what happened, and what to do next. */
export function Notice({ title, text, kind = "empty", children, as: Heading = "h2" }: { title: string; text: string; kind?: "empty" | "error"; children?: ReactNode; as?: "h1" | "h2" }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-16 text-center lg:py-20">
      <StageArt kind={kind} />
      <Heading className="type-title text-3xl">{title}</Heading>
      <p className="text-pretty text-mute">{text}</p>
      {children && <div className="mt-2 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}