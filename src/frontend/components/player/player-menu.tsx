"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { button, iconButton } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { SUBTITLE_LANGS, type Playable, type SubtitleLang } from "@/shared/config/films";
import { savePlayerSettings, usePlayerSettings } from "@/frontend/hooks/use-watching";
import { isRtl, intlTag } from "@/shared/i18n/config";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import type { ApiSubtitleTrack } from "@/frontend/lib/api-subtitles";
import type { EmbedCandidate, VaplayerSubtitleOptions } from "@/shared/lib/embeds";
import { DELAY_STEP, SPEEDS, SUBTITLE_POSITIONS, SUBTITLE_SIZES, withDelay } from "@/frontend/lib/player-settings";
import { parseSubtitles, type Cue } from "@/frontend/lib/subtitles";

interface Props {
  kind: "subtitles" | "settings";
  playable: Playable;
  series: boolean;
  available: SubtitleLang[];
  subtitleLang: SubtitleLang | null;
  subtitleFailed: boolean;
  onRetrySubtitles: () => void;
  height: number;
  onQuality: (height: number | null) => void;
  onSpeed: (speed: number) => void;
  servers?: EmbedCandidate[];
  activeServerUrl?: string | null;
  onSelectServer?: (server: EmbedCandidate) => void;
  apiTracks?: ApiSubtitleTrack[];
  apiLoading?: boolean;
  selectedApiTrackId?: string | null;
  onSelectApiTrack?: (track: ApiSubtitleTrack | null) => void;
  subtitleConfig?: VaplayerSubtitleOptions | null;
  onApplySubtitleConfig?: (config: VaplayerSubtitleOptions | null) => void;
  onUploadSubtitles?: (cues: Cue[], name: string) => void;
  titleName?: string;
  onClose: () => void;
}

const FAVORITES_KEY = "movhous:favorite-servers";

const option =
  "inline-flex min-h-10 items-center gap-1.5 rounded-md bg-white/10 px-3 text-sm font-semibold transition-colors hover:bg-white/20 aria-pressed:bg-snow aria-pressed:text-ink pointer-coarse:min-h-11";

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-2 text-xs font-bold tracking-wider text-mute uppercase">{label}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function qualityLabel(height: number): string | null {
  if (height >= 2160) return "4K";
  if (height >= 1080) return "Full HD";
  if (height >= 720) return "HD";
  return null;
}

export function PlayerMenu({
  kind,
  playable,
  series: _series,
  available,
  subtitleLang,
  subtitleFailed,
  onRetrySubtitles,
  height,
  onQuality,
  onSpeed,
  servers = [],
  activeServerUrl,
  onSelectServer,
  apiTracks = [],
  apiLoading = false,
  selectedApiTrackId = null,
  onSelectApiTrack,
  subtitleConfig = null,
  onApplySubtitleConfig,
  onUploadSubtitles,
  titleName,
  onClose,
}: Props) {
  const { t, lang } = useI18n();
  const settings = usePlayerSettings();
  const panel = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [subView, setSubView] = useState<"main" | "appearance">("main");
  const [uploadedName, setUploadedName] = useState<string | null>(null);

  const [subUrl, setSubUrl] = useState(subtitleConfig?.subUrl ?? "");
  const [subLabel, setSubLabel] = useState(subtitleConfig?.subLabel ?? "English");
  const [subLang, setSubLang] = useState(subtitleConfig?.subLang ?? "en");
  const [subDefault, setSubDefault] = useState(subtitleConfig?.subDefault ?? true);

  const heading = kind === "subtitles" ? t.film.subtitles : t.film.settings;
  const file = subtitleLang && playable.subtitles[subtitleLang]?.file;
  const delay = (file && settings.subtitleDelays[file]) || 0;
  const move = (to: number) => file && savePlayerSettings({ subtitleDelays: withDelay(settings.subtitleDelays, file, to) });
  const missing = SUBTITLE_LANGS.filter((code) => !available.includes(code));
  const heights = [...new Set(playable.sources.map((s) => s.height))].sort((a, b) => b - a);
  const hasAnySubtitles = available.length > 0 || apiTracks.length > 0 || Boolean(uploadedName) || Boolean(subtitleConfig?.subUrl);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      if (raw) setFavorites(JSON.parse(raw));
    } catch { }
  }, []);

  useEffect(() => {
    setSubView("main");
    panel.current?.focus({ preventScroll: true });
  }, [kind]);

  const toggleFavorite = (provider: string) => {
    setFavorites((prev) => {
      const next = prev.includes(provider) ? prev.filter((p) => p !== provider) : [...prev, provider];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch { }
      return next;
    });
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    if (!selected) return;
    const cues = parseSubtitles(await selected.text());
    if (cues.length > 0) {
      setUploadedName(selected.name);
      onSelectApiTrack?.(null);
      onApplySubtitleConfig?.(null);
      onUploadSubtitles?.(cues, selected.name);
      savePlayerSettings({ subtitles: "en" });
    }
    event.target.value = "";
  };

  const handleSubmitUrl = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = subUrl.trim();
    if (!trimmed) return;
    const normalizedLang = subLang.trim() || "en";
    onSelectApiTrack?.(null);
    onApplySubtitleConfig?.({
      subUrl: trimmed,
      subLabel: subLabel.trim() || normalizedLang.toUpperCase(),
      subLang: normalizedLang,
      subDefault,
      dsLang: normalizedLang,
    });
  };

  return (
    <div
      ref={panel}
      // The controls run from left to right in every language, as on any player. This text does not.
      dir={isRtl(lang) ? "rtl" : "ltr"}
      role="dialog"
      aria-label={heading}
      tabIndex={-1}
      className="page-enter absolute inset-0 z-20 flex flex-col overflow-hidden bg-pit/95 p-4 backdrop-blur-md outline-none sm:inset-auto sm:right-4 sm:top-18 sm:max-h-[calc(100%-5.5rem)] sm:w-[34rem] sm:rounded-panel sm:border sm:border-line sm:shadow-2xl"
    >
      <div className="mb-3 flex items-center justify-between border-b border-line pb-2.5">
        <div className="flex items-center gap-2">
          {kind === "subtitles" && subView === "appearance" && (
            <button type="button" className={iconButton} aria-label={t.common.previous} onClick={() => setSubView("main")}>
              <Icon name="previousItem" className="rtl:-scale-x-100" />
            </button>
          )}
          <h2 className="font-bold">{kind === "subtitles" && subView === "appearance" ? t.film.appearance : heading}</h2>
        </div>
        <button type="button" className={`${iconButton} -my-2 -me-2`} aria-label={t.common.close} onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>

      {kind === "subtitles" ? (
        subView === "appearance" ? (
          <div className="space-y-4 overflow-y-auto pe-1">
            <Group label={t.film.subtitleSize}>
              {SUBTITLE_SIZES.map((size) => (
                <button key={size} type="button" className={option} aria-pressed={settings.subtitleSize === size} onClick={() => savePlayerSettings({ subtitleSize: size })}>
                  {t.film.sizes[size]}
                </button>
              ))}
            </Group>
            <Group label={t.film.subtitlePosition}>
              {SUBTITLE_POSITIONS.map((position) => (
                <button key={position} type="button" className={option} aria-pressed={settings.subtitlePosition === position} onClick={() => savePlayerSettings({ subtitlePosition: position })}>
                  {t.film.positions[position]}
                </button>
              ))}
            </Group>
            {file && (
              <Group label={t.film.subtitleTiming}>
                <button type="button" className={option} onClick={() => move(delay - DELAY_STEP)}>{t.film.earlier}</button>
                <button type="button" className={option} onClick={() => move(delay + DELAY_STEP)}>{t.film.later}</button>
                {delay !== 0 && <button type="button" className={option} onClick={() => move(0)}>{t.film.resetTiming}</button>}
                <p role="status" className="basis-full text-xs text-mute">
                  {fmt(t.film.timingNow, { seconds: new Intl.NumberFormat(intlTag[lang], { signDisplay: "exceptZero", minimumFractionDigits: 1 }).format(delay) })}
                </p>
              </Group>
            )}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto sm:grid-cols-2 sm:divide-x sm:divide-line">
              <div className="space-y-3 pe-1">
                <p className="text-xs font-bold tracking-wider text-mute uppercase">{t.film.audio}</p>
                <div className="rounded-lg border border-line bg-white/5 p-4 text-center text-sm text-mute">
                  {t.film.noAudio}
                </div>
              </div>

              <div className="space-y-2.5 sm:ps-4">
                <p className="text-xs font-bold tracking-wider text-mute uppercase">{t.film.subtitles}</p>
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectApiTrack?.(null);
                      onApplySubtitleConfig?.(null);
                      savePlayerSettings({ subtitles: "off" });
                    }}
                    className={`flex items-center justify-between rounded-lg px-3 py-2 text-start text-sm font-semibold transition ${!subtitleLang && !selectedApiTrackId && !subtitleConfig?.subUrl ? "bg-white/15 text-snow" : "text-snow/80 hover:bg-white/10"
                      }`}
                  >
                    <span>{t.film.off}</span>
                  </button>

                  {SUBTITLE_LANGS.map((code) => {
                    const isStatic = available.includes(code);
                    const active = !selectedApiTrackId && !subtitleConfig?.subUrl && subtitleLang === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => {
                          onSelectApiTrack?.(null);
                          onApplySubtitleConfig?.({ dsLang: code });
                          savePlayerSettings({ subtitles: code });
                        }}
                        className={`flex items-center justify-between rounded-lg px-3 py-2 text-start text-sm font-semibold transition ${active ? "bg-white/15 text-snow" : "text-snow/80 hover:bg-white/10"
                          }`}
                      >
                        <span>{t.film.languages[code]}</span>
                        <span className="text-[11px] uppercase text-mute">
                          {isStatic && playable.subtitles[code]?.partial ? t.film.partial : t.film.autoTrack}
                        </span>
                      </button>
                    );
                  })}

                  {apiTracks.map((track) => {
                    const active = selectedApiTrackId === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => {
                          onApplySubtitleConfig?.({
                            subUrl: track.url,
                            subLabel: track.label,
                            subLang: track.lang,
                            subDefault: true,
                            dsLang: track.lang,
                          });
                          onSelectApiTrack?.(track);
                        }}
                        className={`flex items-center justify-between rounded-lg px-3 py-2 text-start text-sm font-semibold transition ${active ? "bg-white/15 text-snow" : "text-snow/80 hover:bg-white/10"
                          }`}
                      >
                        <span className="truncate">{track.label}</span>
                        <span className="ms-2 shrink-0 text-[11px] uppercase text-mute">{track.lang}</span>
                      </button>
                    );
                  })}

                  {subtitleConfig?.subUrl && (
                    <p className="truncate rounded-md bg-white/10 px-3 py-1.5 text-xs text-snow">
                      {subtitleConfig.subLabel || subtitleConfig.subUrl}
                    </p>
                  )}

                  {uploadedName && (
                    <p className="truncate rounded-md bg-white/10 px-3 py-1.5 text-xs text-snow">
                      {uploadedName}
                    </p>
                  )}
                </div>

                {apiLoading && <p className="text-xs text-mute">{t.common.loading}</p>}

                <form onSubmit={handleSubmitUrl} className="space-y-2 rounded-lg border border-line bg-white/5 p-2.5">
                  <input
                    type="url"
                    value={subUrl}
                    onChange={(event) => setSubUrl(event.target.value)}
                    aria-label={t.film.linkAddress}
                    placeholder={`${t.film.linkAddress} (https://…)`}
                    className="w-full rounded-md border border-line bg-pit px-2.5 py-1.5 text-xs text-snow"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={subLabel}
                      onChange={(event) => setSubLabel(event.target.value)}
                      aria-label={t.film.linkLabel}
                      placeholder={t.film.linkLabel}
                      className="rounded-md border border-line bg-pit px-2 py-1 text-xs text-snow"
                    />
                    <input
                      type="text"
                      value={subLang}
                      onChange={(event) => setSubLang(event.target.value)}
                      aria-label={t.film.linkLanguage}
                      placeholder={t.film.linkLanguage}
                      className="rounded-md border border-line bg-pit px-2 py-1 text-xs text-snow"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-snow/85">
                    <input type="checkbox" checked={subDefault} onChange={(event) => setSubDefault(event.target.checked)} />
                    <span>{t.film.linkDefault}</span>
                  </label>
                  <button
                    type="submit"
                    className="w-full rounded-md bg-snow px-3 py-1.5 text-xs font-bold text-ink transition hover:opacity-90"
                  >
                    {t.film.linkUse}
                  </button>
                </form>

                <input
                  ref={fileInput}
                  type="file"
                  accept=".srt,.vtt"
                  className="hidden"
                  onChange={(event) => void handleFileChange(event)}
                />
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="w-full rounded-lg border border-dashed border-line px-3 py-2 text-xs font-semibold text-snow/85 transition hover:border-snow hover:bg-white/10"
                >
                  {t.film.upload}
                </button>

                {subtitleFailed && (
                  <div role="alert" className="text-xs">
                    <p>{t.film.subtitlesFailed}</p>
                    <button type="button" className={button("outline", "mt-1.5")} onClick={onRetrySubtitles}>{t.common.retry}</button>
                  </div>
                )}
                {!apiLoading &&
                  !hasAnySubtitles &&
                  missing.map((code) => (
                    <p key={code} className="text-xs text-mute">{fmt(t.film.missingSubtitles, { language: t.film.languages[code] })}</p>
                  ))}
              </div>
            </div>

            <div className="flex flex-col divide-y divide-line border-t border-line pt-1 text-sm font-semibold">
              <a
                href={`https://www.opensubtitles.org/en/search/sublanguageid-all/moviename-${encodeURIComponent(titleName ?? "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between py-2.5 text-snow/90 transition hover:text-snow"
              >
                <span>{t.film.searchOn}</span>
                <Icon name="external" className="size-4 text-mute" />
              </a>
              <button
                type="button"
                onClick={() => setSubView("appearance")}
                className="flex items-center justify-between py-2.5 text-start text-snow/90 transition hover:text-snow"
              >
                <span>{t.film.appearance}</span>
                <Icon name="right" className="size-4 text-mute rtl:-scale-x-100" />
              </button>
            </div>
          </div>
        )
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto sm:grid-cols-2 sm:divide-x sm:divide-line">
            <div className="space-y-3 pe-1">
              <p className="text-xs font-bold tracking-wider text-mute uppercase">{t.film.quality}</p>
              <div className="flex flex-col gap-1">
                {heights.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onQuality(null)}
                    className={`flex items-center justify-between rounded-lg px-3 py-2 text-start text-sm font-semibold transition ${settings.quality === null ? "bg-white/15 text-snow" : "text-snow/80 hover:bg-white/10"
                      }`}
                  >
                    <span>{t.film.auto}</span>
                  </button>
                )}
                {heights.map((value) => {
                  const active = heights.length === 1 || settings.quality === value;
                  const badge = qualityLabel(value);
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => heights.length > 1 && onQuality(value)}
                      className={`flex items-center justify-between rounded-lg px-3 py-2 text-start transition ${active ? "bg-white/15 text-snow" : "text-snow/80 hover:bg-white/10"
                        }`}
                    >
                      <span className="text-sm font-bold">{value}p</span>
                      {badge && <span className="text-xs text-mute">{badge}</span>}
                    </button>
                  );
                })}
              </div>
              {height > 0 && <p className="text-xs text-mute">{fmt(t.film.playingAt, { quality: `${height}p` })}</p>}
            </div>

            <div className="space-y-2 sm:ps-4">
              <p className="text-xs font-bold tracking-wider text-mute uppercase">{t.film.server}</p>
              {servers.length > 0 ? (
                <div className="flex flex-col gap-1">
                  {servers.map((srv) => {
                    const active = activeServerUrl === srv.url;
                    const fav = favorites.includes(srv.provider);
                    return (
                      <div
                        key={srv.url}
                        className={`flex items-center justify-between rounded-lg px-3 py-2 transition ${active ? "bg-white/15 text-snow" : "text-snow/80 hover:bg-white/10"
                          }`}
                      >
                        <button type="button" onClick={() => onSelectServer?.(srv)} className="min-w-0 flex-1 truncate text-start text-sm font-semibold">
                          {srv.label}
                        </button>
                        <button
                          type="button"
                          aria-label={fmt(t.film.favoriteServer, { name: srv.label })}
                          aria-pressed={fav}
                          onClick={() => toggleFavorite(srv.provider)}
                          className={`ms-2 text-xs transition ${fav ? "text-accent" : "text-mute hover:text-snow"}`}
                        >
                          {fav ? "♥" : "♡"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-mute">{t.film.direct}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <span className="me-1 text-xs font-bold tracking-wider text-mute uppercase">{t.film.speed}</span>
            {SPEEDS.map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => onSpeed(speed)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${settings.speed === speed ? "bg-snow text-ink" : "bg-white/10 text-snow/80 hover:bg-white/20"
                  }`}
              >
                {speed}x
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
