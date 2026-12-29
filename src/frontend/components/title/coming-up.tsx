import Link from "next/link";
import { Icon } from "@/frontend/components/ui/icons";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { fmt, formatDate } from "@/shared/i18n/format";
import type { Episode } from "@/shared/types/title";

type Entry = Pick<Episode, "number" | "name" | "overview" | "date">;

/** "Episode 3: The Potion", or "Episode 3" while TMDB has no name but that one. */
export const episodeLabel = (t: Dictionary, { number, name }: Pick<Episode, "number" | "name">) =>
  fmt(t.title.episodeN, { n: number }) + (name && !/^[eé]pisode \d+$/i.test(name) ? `: ${name}` : "");

interface Props {
  episodes: Entry[];
  lang: Locale;
  t: Dictionary;
  /** Of the heading "Coming up". */
  level?: 2 | 3;
  className?: string;
  /** Where an episode leads. */
  href: (number: number) => string;
}

/** Episodes that have not aired: a number and a date, without a picture that does not exist yet. */
export function ComingUp({ episodes, lang, t, level = 3, className = "", href }: Props) {
  if (!episodes.length) return null;
  const Heading = `h${level}` as "h2";
  const Name = `h${level + 1}` as "h3";
  return (
    <div className={className}>
      <Heading className="mb-3 text-lg font-bold">{t.title.comingUp}</Heading>
      <ol className="border-b border-line">
        {episodes.map((episode) => {
          const label = episodeLabel(t, episode);
          return (
            <li key={episode.number} className="relative border-t border-line transition-colors hover:bg-snow/5">
              <div className="flex min-h-12 items-center gap-4 py-2">
                <Name className="min-w-0 flex-1 font-semibold leading-snug">
                  <Link href={href(episode.number)} className="after:absolute after:inset-0 after:content-['']">{label}</Link>
                </Name>
                <span className="shrink-0 text-sm text-mute">{episode.date ? formatDate(lang, episode.date) : t.title.noDate}</span>
                <Icon name="right" className="size-5 shrink-0 text-mute" />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
