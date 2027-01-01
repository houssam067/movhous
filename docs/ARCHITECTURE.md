# How MOVhous is built

Next.js (App Router), React, TypeScript and Tailwind CSS. The other runtime packages are Motion (the current name of Framer Motion), the typeface, `pg` (the PostgreSQL client), and `server-only`, which stops server code from being bundled for the browser.

```
src/
  app/            Routes. Next.js needs them here: the folders are the addresses of the site
    [lang]/       Pages (frontend). (site) has the full navigation, theater and watch have almost none
    api/          Addresses the browser asks for data (backend). They check a request and pass it to backend/
  frontend/       What visitors see
    components/   Interface, grouped by feature
    config/       Homepage and Discover rows
    hooks/        Library, profiles, recent searches, suggestions, media queries
    i18n/         Hands the texts of the page's language to the components
    lib/          Helpers of the interface: player, motion, notifications
    styles/       Design tokens and the curtain motif
  backend/        What only the server runs
    accounts/     Accounts, sessions, passwords and limits
    db/           Connections to the database
    tmdb/         The only code that talks to TMDB
    api.ts        Answers of the routes that pass on TMDB data
    mail.ts       Sends mail
  shared/         Used by both sides, and dependent on neither
    config/       Films, mood recipes, Hidden Gems thresholds, genre ids
    i18n/         English and Arabic texts, number and date formats
    lib/          Small pure helpers: filters, paths, trailer ranking, metadata
    types/        The shapes both sides use
  proxy.ts        Sends an address without a language to the right one. Next.js needs it here
db/migrations/    The tables of the database
scripts/          Commands for the database, backups and starting the site
tests/            Unit tests, browser tests and the TMDB stand-in
```

`backend/` never imports from `frontend/`, and `shared/` imports from neither. Pages and server components of the frontend call `backend/tmdb` directly, because Next.js renders them on the server; code that runs in the browser takes only types from there and asks `app/api` for data. It stays one Next.js app, so it is built and deployed as one.

Paths below start in the folder their part belongs to: `components/`, `hooks/` and `styles/` in `frontend/`, the others as written.

## Data

`backend/tmdb/client.ts` sends every request. It adds the credential, runs at most 20 requests at once, stops waiting after 8 seconds, and retries rate limits, server errors and network failures up to three times. It respects `Retry-After`. Failed answers are never cached.

Good answers are cached by Next.js: 10 minutes for search, 1 hour for most lists and titles, 1 day for top rated, Hidden Gems and people, 1 week for genres and keywords. Pages are rendered per request on top of that cache, so a build needs no credential.

If an Arabic synopsis or biography is missing, the English one is shown with a note. Trailers follow the same idea: the visitor's language first, then English, then the original language.

**Trailer order** (`shared/lib/videos.ts`): trailers, then teasers, clips and featurettes. Within a kind: official first, then the visitor's language, then videos whose name says "trailer" (TMDB also files review spots as trailers), then the newest. Only YouTube videos are kept.

## Rows and rankings

The homepage is short: the two Top 10 rows, what this browser is watching, and the rows of `homeRails` in `frontend/config/rails.ts`, with one well rated film across the full width in the middle (`getSpotlight` in `backend/tmdb/leads.ts`, another film each day). The other rows and Recommended for You are on Discover (`discoverRails`). `frontend/lib/rows.ts` shows each title in the first row it belongs to and skips it in later ones, except in the Top 10. "View all" opens the complete list. A row left with nothing is hidden; a row that fails offers a retry. Every ranking says on the page where it comes from.

| Row | Basis |
| --- | --- |
| Trending, Top 10 | TMDB's trending lists, for today or for this week. They measure activity on TMDB, not streams or box office |
| Popular Movies, Popular TV Series | Popularity on TMDB, because the site does not track its visitors. Among series, daily news, talk, reality and soap shows are left out |
| Latest Episodes | Popular series with an episode in the last seven days, newest first, without daily programmes. TMDB's list names the series and the details of each one name the episode, so a page costs up to 21 requests, cached for an hour |
| Top Rated | TMDB's own top rated lists, films and series in turn |
| Coming Soon, Upcoming Movies | Popular films opening in the next six weeks, by date |
| Most Anticipated | Films opening more than six weeks from now, by popularity on TMDB |
| Award-Winning | Academy Award for Best Picture winners, from the public TMDB list 28 kept by Travis Bell. TMDB's API has no awards data. The list id is in `shared/config/collections.ts` |
| Recommended for You | TMDB's recommendations for up to six titles this browser remembers: watched first, then favorites, My List and recently viewed. Titles that several of them share come first (`shared/lib/recommend.ts`). A new visitor has no such row |
| Continue Watching | Positions saved in this browser. The row is hidden when there are none |

## Full films

`[lang]/watch` plays the films and episodes listed in `shared/config/films.ts`. See [Watching full films](PLAYBACK.md).

## Services for a title

The Watch button on the page of a title without a film on this site is one link to a legal service in the visitor's country (`title/service-link.tsx`, `bestOffer` in `shared/lib/watch.ts`): what a subscription covers first, then free or with ads, then rent, then sale. TMDB gets the services from JustWatch (`backend/tmdb/watch.ts`) and asks for the credit shown under the button, beside the choice of country. TMDB gives no link to each service, so the button opens the service's own search for the title. When none of the services has a dependable address for that, it opens TMDB's page with the links and names no service. Without a service in the country there is no button.

Every episode is a link, in every season and in the specials, and `shared/lib/episode-href.ts` says where to: our own player for an episode in `shared/config/films.ts`, the theater for any other. The theater of an episode (`player/episode-theater.tsx`) shows only official videos: the episode's own, then its season's trailers, then those of the series, each with a label that says which it is. The list (`title/episode-panel.tsx`) is the same on the page of a series, in the theater and beside our player. In the theater a press changes the episode in place: the list and the player stay, and a trailer that both episodes share goes on. "Spoiler mode" and "Autoplay next" are the same saved choices as on the watch page. When a trailer ends, autoplay goes to the next episode and plays its video, unless that one was already seen to its end.

Watching always comes before the trailer: in the hero, banners, previews and the picker the main button plays a title from `shared/config/films.ts` ("Watch Movie", "Watch S1 E1") (`components/title/watch-film.tsx`). The first country is the one chosen before, then the one in the browser's language settings, then the default of the page's language.

## Details window

Following a title link inside the site opens its details in a window over the current page (`app/[lang]/(site)/@modal`, a Next.js parallel route with intercepting routes). The address changes, so it can be shared, and opening that address directly shows the full page. Titles opened from inside the window replace each other, so closing always returns to the page underneath.

## No video behind the hero

YouTube does not allow anything to be drawn over its player, and the hero has text over its picture. So the hero uses TMDB artwork. YouTube is contacted only on a trailer page. Trailers never start by themselves.

The hero shows the logo of each film or series over TMDB artwork (`home/hero-title.tsx`). `rankLogos` in `shared/lib/logo.ts` puts the visitor's language first, then English, then logos without a language. `backend/tmdb/logo.ts` takes the first one whose own pixels can be read on the shaded photo; without one, or without `sharp`, the title is set in the site's type. All logos cover the same area inside one box, and stay the heading of the slide with the title as their text.

## Moods

TMDB has no mood field. `shared/config/moods.ts` describes each mood as fixed filters: at least one of some genres, none of others, at least one of some TMDB keywords, a minimum rating and vote count, and sometimes a runtime. Movies and series have separate recipes because TMDB gives them different genres. Keywords are written as names, turned into ids through TMDB's keyword search, and used only on an exact match. Each mood page shows the filters that were really applied.

**Pick something for me** combines a mood with the visitor's genre, rating and time limit, then draws at random from the first ten result pages. The stricter value always wins. The reasons shown come from the title's own TMDB data.

## Search

TMDB's search can narrow by year, for films or series only. Everything else (genre, rating, language, order, and the split between actors and directors) is applied by the server to the first five pages of answers, which is the 100 closest matches. The page says so when there were more. Runtime is not in TMDB's search answers, so that filter exists on the Movies and TV Series pages instead. Actors and directors are told apart by the one main job TMDB records for each person.

## Hidden Gems

`shared/config/gems.ts` sets the thresholds: rating 7.5 or more, 300 to 4,000 votes, and popularity 15 or less for movies, 40 for series (TMDB scores series much higher). TMDB cannot filter by popularity, so that one is applied afterwards. Each page of gems is therefore drawn from three TMDB pages, and may still vary in length. Visitors can move every limit on the page, within `GEM_OPTIONS`; their choice lives in the address. The `GEMS_*` variables override the defaults.

## Saved in the browser

`rideau:profiles:v1` (names and avatars of up to 8 profiles, and the one in use; an avatar of one's own is `me` and one digit for each part, see `shared/lib/look.ts`), `rideau:library:v1` (favorites, My List, last 60 viewed), `rideau:progress:v1` (position in up to 12 unfinished trailers), `rideau:watching:v1` (position in up to 20 unfinished films and series), `rideau:player:v1` (volume, speed, quality and subtitles), `rideau:country:v1` (country for the services), `rideau:searches:v1` (last 6 searches) and `rideau:pick:v1` (last picker settings) in local storage, and one cookie, `rideau_lang`, for the language. Lists, positions and recent searches belong to a profile: the first uses the plain keys, so nothing saved before profiles is lost, and each further one adds `:` and its id (`hooks/use-profiles.ts`). Damaged data is dropped instead of breaking the page.

## Accounts

An account is optional. `db/migrations` holds the tables as plain SQL, run in order by `scripts/migrate.mjs`: `users`, `sessions`, `profiles`, `entries` (one row per title in a list), `follows` (the same columns, for followed series), `password_resets` and `attempts`. Deleting a user deletes everything below it. `backend/db` holds the connections, `backend/accounts` the rules, and `app/api/account` the routes, which only pass requests on.

- **Browser first.** Lists are still read from and written to local storage, so the site stays quick and works offline. `hooks/account-sync.ts` keeps what the server last said in `rideau:synced:v1:<profile>` and sends only the difference (`shared/lib/sync.ts`), two seconds after a change, when the page closes, and when the connection is back. The answer is the whole profile, so changes from other browsers arrive with it.
- **Apart from the browser's own profiles.** `rideau:account:v1` remembers the id and the email, and `rideau:profiles:v1@<account>` its profiles. Logging out removes them all; the profiles of the browser stay as they were. When a session ends by itself, the lists stay until the next login, so nothing unsent is lost.
- **Bringing lists along** (`planImport`) adds missing titles to the profile of the same name, or makes a new profile while there is room. Entries that exist in the account are never replaced.
- **Limits per profile**: 60 viewed, 12 trailers, 20 films and series under way, 1,000 favorites and 1,000 in My List. The oldest make way.
- **Google** (`backend/accounts/google.ts`): the browser goes to Google with a state, a nonce and a PKCE challenge kept in a short-lived cookie, and comes back to `/api/account/google/callback`. `identities` ties Google's own number of a person to an account, so a changed address does not matter. An account that has a password is never opened this way. An account made this way has no password, so deleting it asks for the email address.
- **Last used**: `rideau_login` remembers for a year which button was used, only to mark Google on the login page.
- **No database**: every route answers 503, the login and sign-up pages still open and say that accounts are unavailable, and everything else goes on.

## New episodes and suggestions

`shared/lib/follows.ts` keeps each followed series with the day up to which its episodes were seen. `/api/follows` gets series ids with those days, and `backend/tmdb/news.ts` answers from `last_episode_to_air` and `next_episode_to_air`; a season is only loaded when something in it is new. The browser asks at most once an hour. A missing date is said, never guessed.

`/api/recommend` takes up to six titles and names, for each suggestion, the title that led to it. `hooks/use-for-you.ts` chooses those titles, leaves out what is saved already, and holds the off switch, which stays in the browser.

## Forgotten passwords

`backend/accounts/reset.ts` answers before it looks for the account. The link starts with `SITE_URL`, never with a header of the request, and its token stands after the `#`, so it is in no server's log. Only its hash is stored. Using it ends every session.

## Security

A Content Security Policy allows images only from TMDB, frames only from YouTube, and video only from Wikimedia and the Internet Archive. Address parameters are checked before they are used. Text from TMDB and from subtitle files is always escaped. `/api/recommend` accepts at most six well-formed ids and keeps nothing.

Passwords have at least 10 characters and are stored as scrypt hashes (N 2^17, r 8, p 1, own salt), two at a time so that many logins cannot use up the memory. A session is 32 random bytes in an `HttpOnly`, `SameSite=Lax` cookie, `Secure` in production, for 30 days; the database has only its SHA-256. Changing the password ends all other sessions. A wrong email and a wrong password get the same answer after a similar time. Attempts are counted in the database, under a hash: 10 logins per email and 50 per address in 15 minutes, 20 new accounts per address in an hour. Signing up with an email that is in use has to be refused, which does reveal it; that is why sign-ups are limited too. Changing requests must come from the site's own origin as JSON. Every query has parameters, and every query about a profile also names its user. Error logs hold only the kind of the error.

The forms for a new account and for a forgotten password hold a field that people cannot see or reach (`account/trap.tsx`). A program that fills it in is refused before the database is asked.

Behind a proxy, the address used for the limits is the last one in `X-Forwarded-For`, so the proxy must set it.

## Design

| Token | Value | Use |
| --- | --- | --- |
| `ink` | `#080808` | Page |
| `pit` | `#141414` | Windows, menus |
| `card` | `#1b1b1b` | Cards |
| `raise` | `#262626` | Hover, secondary buttons |
| `line` | `#292929` | Borders |
| `snow` | `#ffffff` | Text |
| `mute` | `#b3b3b3` | Secondary text |
| `accent` | `#e50914` | Main action, current page, progress |
| `accent-hot` | `#f6121d` | Hover on the main action |

Red marks what to press, what is chosen and where you are. It is not used for decoration, headings, ratings or missing pictures, and never used for small text, where it would be hard to read on black.

One typeface, Archivo, in three widths: expanded for titles, normal for reading, condensed for credits. The curtain is the one recurring motif: red in the logo and in front of the player, grey where a picture is missing.

The stylesheet has no cascade layers on purpose. Some browser extensions add their own unlayered rules, which would beat layered ones and turn links black. A browser test guards this.

## Phones

Everything here applies below 48rem (`PHONE` in `hooks/use-sheet-drag.ts`, `max-md:` in the styles). A phone held sideways uses the `short` variant.

- `--header` is the height of the header. The log in and sign-up pages (`isEntry` in `layout/nav-links.ts`) have the logo in their own panel instead, without header or bottom bar. Pictures at the top of a page start that much higher. `Header` puts `data-header-away` on the page while people scroll down; the header, and whatever has the class `under-header`, move out of the way.
- `Sheet` is a modal `<dialog>`, so Escape closes it, and so does Back in browsers that send it to dialogs. `useSheetDrag` pulls it down, only while its content is at the top. The menu and the details window use the same hook.
- `FilterBar` and the season lists show `Select` on wide screens and a sheet on phones.
- `PageArt` gives a title's page TMDB's tall picture without lettering, when there is one.
- `app/manifest.ts` and `public/icons` make the site installable. There is no offline copy, and nothing of an account is cached.

## Motion

Every curve, duration and keyframe is in `styles/motion.css`. `frontend/lib/motion.ts` repeats the numbers for the few animations started from code, and a unit test keeps the two equal. Four curves, the last of them (*spring*) for small things that were pressed: *curtain* for things that open or travel, *settle* for things that arrive, *leave* for things that go. Things leave faster than they arrive.

- **CSS first.** Hover, press, entrances and the Theater curtain are plain CSS on `transform`, `opacity` and small clips. Motion (Framer Motion) is used where something has to animate while React removes it: search, menus and notifications. GSAP was not needed.
- **Between pages** (`components/motion/scene.tsx`): React's `ViewTransition`. `Scene` carries a title's artwork from its page to the Theater screen. `Swap` replaces a collection in place: another mood, tab, filter or page.
- **Details window** (`title-modal.tsx`): grows out of the poster that was pressed and returns to it (`frontend/lib/window-origin.ts`).
- **Rows** play their entrance once, when reached. The script hides them first, so without scripts everything is visible.
- **Leaving the Theater** goes back to the page and position people came from when that is certain (`frontend/lib/theater-exit.ts`), otherwise to the title's page.
- **Sound:** the interface has none.

- **Under a press** (`components/motion/touches.tsx`, class `press`): a ring at the finger, a button that gives way and springs back, and pages that slide the way the link points (`lib/way.ts`), mirrored in Arabic. `ClickLight` is the spotlight of the avatar builder; it only answers presses.
- **Log in and sign-up** (`account/enter-form.tsx`, `account/entry-films.tsx`): one page holds both forms. The link below them changes the address without loading a page, and what both forms have glides to its new place. Today's films take turns beside the form, or above it on phones; they stop while someone writes, by their button, and with reduced motion.
- **Lists** (`hooks/use-collapse.ts`): a removed title shrinks away while the others glide together, and Undo opens it again. Only transform and opacity move.

"Reduce motion" in the system settings switches all of it off, in one place at the end of `globals.css`.

## Look and feel rules

- White means "chosen" (tabs, chips, switches). Red is for the main action and for "you are here" in the menus.
- `src/frontend/components/ui/button.ts` holds the shared looks: `button`, `iconButton`, `chip`, `field`, `sectionTitle` and `actionRow`. Use them instead of writing the classes again.
- Posters, stills and portraits carry `framed`, a hairline that keeps dark artwork apart from the black page.
- Pages without their own menu link light up the section they belong to (`inSection` in `layout/nav-links.ts`).
- On phones, tabs stay on one line that scrolls, and the main button under a title takes the full width.
- A line that says something is missing next to other content uses `quiet` (a panel) or `noAction` (icon and text in a button row). A whole empty page uses the curtain drawing.
- Loading placeholders have the shape of the page that is coming (`ui/skeleton.tsx`); `(site)/loading.tsx` picks one by path. Change a page's layout and its placeholder together.
- Pages without a large picture sit on `page-light`. A picture that fails leaves a curtain, never a bare rectangle.
- The Tailwind variant `short:` is for phones held sideways (at most 30rem high): the title and its main button must stay in view.
- `--scrollbar` holds the scrollbar's width, so that nothing jumps when a dialog hides it.
- The page and the details window of a title take their light from the strongest colours of its poster and wide picture (`backend/tmdb/tones.ts`, `shared/lib/tone.ts`, `title/poster-light.tsx`). The light always has the same brightness, so the text keeps its contrast. Buttons stay red.
- The premiere calendar (`/calendar`) asks TMDB for one day at a time. It names an episode only when TMDB dates one to exactly that day. My List is compared in the browser and not sent.
- The ratings map of a series (`title/ratings-grid.tsx`, `shared/lib/ratings.ts`) shows the rating TMDB users gave each episode, without specials. `backend/tmdb/ratings.ts` asks for several seasons in one request. The page brings the first ten; the button asks `/api/ratings` for the others. When a season has more than 30 episodes, the seasons are cut into lines of 20. A note takes the place of the map when less than a fifth of the aired episodes have a rating. "Best" looks only at episodes with at least 5 votes. The seven colours get lighter step by step, and `ratings.test.ts` checks the contrast of the numbers on them. Each square is a link to its episode.
- A series page has tabs (`title/title-tabs.tsx`): Episodes, Ratings, Cast and Videos. The open one is in the address as `?tab=`, and all of them are in the HTML.
- A title is written with its own logo where one can be read on the photo behind it (`title/logo-title.tsx`, `backend/tmdb/logo.ts`), and in our type otherwise. Movies, TV Series and Anime open with a title that is not in the homepage hero (`backend/tmdb/leads.ts`).
- Covers do nothing under a mouse, except that the save button appears.
- A mood card shows a photo from the mood's own list, under a shade that keeps white letters readable on any photo (`backend/tmdb/moods.ts`, kept for a week).
- The signal line in the header (`layout/ping-signal.tsx`, shape and pace in `frontend/lib/ping-line.ts`) goes through the last real measurements: one every 10 seconds while the tab is visible, none when it is hidden or, after the first round, when the browser saves data. It times a small picture from TMDB's image server, which the page uses anyway (`hooks/use-connection.ts`; the limits are in `frontend/lib/connection.ts`). The site's own server would say nothing about the visitor's connection when it runs on the same computer. The digits of the time roll like an odometer (class `reel` in `styles/motion.css`), as long as the needle moves.
