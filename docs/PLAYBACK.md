# Watching full films

`src/shared/config/films.ts` lists every film and episode the site plays from beginning to end. A title is there only because its licence was checked on the page named as its `source`. Everything else on the site leads to official trailers and to legal services ("Where to watch").

## Add a title

1. **Check the permission.** Public domain, an open licence, or written permission from whoever owns the film. A working address, an embed code or an API key is not a permission. Keep the proof: its address goes in `licence.source`.
2. **Find its TMDB id** in the address of its page on themoviedb.org.
3. **Add it to `FREE_TITLES`** with its sources, licence and credit. `film(...)` is for a film; copy the `tv` entry for a series, with one entry per episode under its season. The player tries the sources in order of size and skips those a browser cannot play.
4. **Add its host** to `media-src` in `next.config.ts` when it is a new one, and to the test in `tests/unit/playback.test.ts`.
5. **Add the subtitles**, if there are any, as `public/subtitles/<name>.ar.srt` and `<name>.en.srt` (`.vtt` works too), saved as UTF-8 and timed for that exact version of the film. Set `partial: true` when they stop early.
6. If the owner also publishes the film on YouTube or Vimeo, that player can be its reserve: `embed: { provider, id }`, with the id of that upload. A film with only an `embed` leaves `sources` empty.
7. Run `npm run check`. It fails on a listed file that is missing, unreadable, or in the wrong language.

The Watch button, the watch page, the episode list and the resume button follow from that entry.

For films of your own or licensed ones, host the files on a service that answers range requests, which seeking needs. A provider that needs a secret or signed addresses must be called from the server, with its key in `.env.local`; never put a key in `films.ts`, which reaches the browser.

`npm run check:sources` asks the real hosts whether every film still answers. It asks for two bytes of one file per film, one at a time, and waits longer after each 429.

## Players of other sites

`shared/lib/embeds.ts` holds one adapter per site: the shape of its ids, how it writes addresses, start time and subtitle language, and how to ask whether an upload still exists. To add a site, add its name to `EmbedProvider`, write its adapter from its own documentation, and put its origin in `frame-src` in `next.config.ts`.

An adapter takes the id of one upload, listed next to its licence. It never takes a TMDB or IMDb id: a service that plays any film by such an id cannot show a licence for each of them.

The frame is sandboxed: no pop-ups, no moving the page elsewhere. The page cannot see inside it, so the place is not saved and an episode does not lead to the next one by itself; the episode buttons still work. Subtitles there are those of the other site. Under the player the visitor chooses Arabic, English or none, and the adapter passes that language to the site's player where the site has such an option.

The Blender films have Blender's own YouTube uploads as their reserve. The Internet Archive has no adapter: in December 2026 its embed page stopped with a script error and showed nothing, in every browser and for every film tried. Its files play directly, which is how the site uses them.

## Why there is no embed from vaplayer.ru

It was looked at in December 2026, and checked again the same month. It offers players for commercial films by IMDb or TMDB id, but its terms, API, FAQ and DMCA addresses all return the same generic home page of a video upload service ("PlayBox"). They name no operator, no agreement and no contact. Public extractors show that an embed page loads its picture from other origins that change (`brightpathsignals.com`, `nextgencloudfabric.com`) and asks `streamdata.vaplayer.ru` for the stream, so the page runs a stranger's scripts and the source of the films is unknown. Its player takes only a language preference, not a choice of subtitle tracks, so subtitles cannot be limited to Arabic and English. An embed keyed by IMDb or TMDB id also cannot show a licence per title. Integration stays off until the operator gives written proof of the rights for the catalogue and for embedding it on this site.

## The player

`components/player/film-player.tsx` is a plain `<video>` with the site's own controls.

- **Quality** follows the size of the player and the speed the browser reports. After three interruptions it settles for a smaller picture. A source that fails, or stands still for 35 seconds, makes way for the next one; after the last one the visitor can try again, or use the other site's player if the film has an `embed`.
- **Subtitles** (`use-subtitles.ts`, `frontend/lib/subtitles.ts`) are read from SRT or WebVTT and handed to the browser as a text track, which keeps them in time at any speed and after any jump. Their timing can be moved in steps of half a second, which is remembered for that file, and they can stand at the bottom or the top. The page draws them itself, so Arabic runs from right to left in a suitable typeface at the chosen size. In full screen on an iPhone only the video is shown, so there the browser draws them.
- **Arabic and English** are the only languages. One without a file is never offered, and the menu says that it is missing.
- **Place**: saved every five seconds, on pause and on leaving. From 95% a film counts as finished, and an episode makes way for the next one, unless the visitor chose otherwise in the settings.
- **Wikimedia and Chrome**: Wikimedia sends the ETag of a video without quotes, and Chrome then gets the whole film instead of the part it asked for, so playing and seeking hang. `public/film-worker.js` is a small service worker that asks for the part again without Chrome's cache. It stores nothing. Delete it, `frontend/lib/film-worker.ts` and the `connect-src` entry once Wikimedia has fixed the header.

## Limits to know

- "Public domain (US)" films may still be protected in other countries. The page says so. Remove them if you publish the site for a country where that matters.
- *Pioneer One* is CC BY-NC-SA: it must leave the list if the site ever makes money.
- The Arabic subtitles of *Tears of Steel* stop after about five minutes, and are marked as partial. *The General* has none.
- The files belong to other people's servers. For a busy site, host copies yourself.
