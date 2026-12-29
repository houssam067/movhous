"use client";

import Link from "next/link";
import { button, iconButton } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { Poster } from "@/frontend/components/ui/poster";
import { Sheet } from "@/frontend/components/ui/sheet";
import { useFollowActions, type FollowedNews } from "@/frontend/hooks/use-follows";
import { fmt, formatDate } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import type { NewsEpisode } from "@/shared/lib/follows";
import { titlePath } from "@/shared/lib/paths";

/** Episodes listed per series. The rest is a number. */
const LISTED = 4;

export const UnseenCount = ({ n, className = "" }: { n: number; className?: string }) =>
  n ? <span aria-hidden="true" className={`grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-bold tabular-nums text-white ${className}`}>{n > 99 ? "99+" : n}</span> : null;

export function AlertsBell({ unseen, onOpen }: { unseen: number; onOpen: () => void }) {
  const { t } = useI18n();
  const label = unseen ? fmt(t.follows.bellUnseen, { n: unseen }) : t.follows.bell;
  return (
    <button type="button" className={`${iconButton} relative`} aria-haspopup="dialog" aria-label={label} title={label} onClick={onOpen}>
      <Icon name="bell" className="size-6" />
      <UnseenCount n={unseen} className="absolute end-0 top-0.5" />
    </button>
  );
}

/** What came out in the series someone follows, and what comes next. */
export function AlertsSheet({ list, unseen, onClose }: { list: FollowedNews[]; unseen: number; onClose: () => void }) {
  const { lang, t } = useI18n();
  const { stop, allSeen } = useFollowActions();
  const short = (e: NewsEpisode) => fmt(t.rails.episode, { season: e.season, number: e.number });
  const fresh = list.filter((s) => s.fresh.length).sort((a, b) => b.fresh[0].date.localeCompare(a.fresh[0].date));
  // The nearest date first, those without one last.
  const following = [...list].sort((a, b) => (a.next?.date ?? "9").localeCompare(b.next?.date ?? "9"));
  const picture = "relative w-12 shrink-0 overflow-hidden rounded-md";
  const name = "font-bold underline-offset-4 hover:underline";

  if (!list.length) {
    return (
      <Sheet title={t.follows.title} onClose={onClose}>
        <p className="font-bold">{t.follows.emptyTitle}</p>
        <p className="mt-1 text-pretty text-mute">{t.follows.emptyText}</p>
        <Link href={`/${lang}/tv`} onClick={onClose} className={button("primary", "mt-5")}>{t.follows.browse}</Link>
      </Sheet>
    );
  }
  return (
    <Sheet title={t.follows.title} onClose={onClose}>
      {fresh.length ? (
        <>
          <ul className="border-b border-line">
            {fresh.map(({ follow: { title }, fresh: episodes }) => (
              <li key={title.id} className="flex gap-4 border-t border-line py-4">
                <div className={picture}><Poster path={title.poster} title={title.title} alt="" sizes="3rem" /></div>
                <div className="min-w-0 flex-1">
                  <Link href={titlePath(lang, title)} onClick={onClose} dir="auto" className={name}>{title.title}</Link>
                  <ul className="mt-1 space-y-1">
                    {episodes.slice(0, LISTED).map((e) => (
                      <li key={`${e.season}-${e.number}`} className="flex justify-between gap-4 text-sm">
                        <span className="min-w-0 truncate">{short(e)}{e.name && <>: <bdi>{e.name}</bdi></>}</span>
                        <span className="shrink-0 text-mute">{formatDate(lang, e.date)}</span>
                      </li>
                    ))}
                    {episodes.length > LISTED && <li className="text-sm text-mute">{fmt(t.follows.more, { n: episodes.length - LISTED })}</li>}
                  </ul>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" className={button("ghost", "mt-4")} onClick={allSeen}><Icon name="check" />{t.follows.allSeen}</button>
        </>
      ) : list.some((s) => s.state === "known") && <p className="text-mute">{t.follows.nothingNew}</p>}
      <p role="status" className="sr-only">{unseen ? fmt(t.follows.bellUnseen, { n: unseen }) : ""}</p>

      <h3 className="mb-3 mt-7 text-lg font-bold">{t.follows.following}</h3>
      <ul className="border-b border-line">
        {following.map(({ follow: { title }, next, state }) => (
          <li key={title.id} className="flex items-center gap-4 border-t border-line py-2">
            <div className="min-w-0 flex-1">
              <Link href={titlePath(lang, title)} onClick={onClose} dir="auto" className={name}>{title.title}</Link>
              <p className="text-sm text-mute">
                {next ? fmt(t.follows.next, { episode: short(next), date: formatDate(lang, next.date) }) : { known: t.follows.noDate, loading: t.follows.checking, failed: t.follows.failed }[state]}
              </p>
            </div>
            <button type="button" aria-label={fmt(t.follows.unfollowOf, { title: title.title })} onClick={() => stop(title)} className="min-h-11 shrink-0 text-sm font-semibold text-mute underline-offset-4 hover:text-snow hover:underline">{t.follows.unfollow}</button>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-pretty text-sm text-mute">{t.follows.note}</p>
    </Sheet>
  );
}
