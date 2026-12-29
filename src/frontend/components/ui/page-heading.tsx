import type { CSSProperties, ReactNode } from "react";
import { TitleReveal } from "@/frontend/components/motion/title-reveal";

export function PageHeading({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
      <div className="max-w-3xl">
        <h1 className="type-title text-4xl sm:text-5xl lg:text-6xl"><TitleReveal text={title} /></h1>
        {text && <p style={{ "--d": "140ms" } as CSSProperties} className="rise mt-4 text-pretty text-lg text-mute">{text}</p>}
      </div>
      {children}
    </div>
  );
}
