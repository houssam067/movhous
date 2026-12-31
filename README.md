# MOVhous

Discover films and TV series through their official trailers, in English and Arabic.

The site was called Rideau at first, and the names of its storage, database and container still are. It counts visits with Vercel Web Analytics, which uses no cookies, and an account is optional. The only full films on it are a few that everyone may watch and share: silent classics in the public domain and open films.

- A homepage with a rotating hero, Top 10 rows and Continue Watching Trailers
- Ten films and a series to watch in full, with Arabic and English subtitles where they exist
- Continue Watching and Recommended for You, from what this browser remembers
- Search for movies, series, actors and directors, with filters and sorting
- New & Popular, Discover by Mood, Hidden Gems with adjustable criteria, and a picker for undecided evenings
- Details in a window over the page, a large trailer player that remembers where you stopped
- A Watch button that opens a legal service with the title, by country
- Every episode of every season opens in the theater, with its official trailer
- A premiere calendar, title pages in the colours of their artwork, and a sign for the speed of the connection
- Latest Episodes: popular series with an episode in the last seven days
- Follow a series: a bell counts its new episodes and shows the next dates, from TMDB
- Suggestions from your own lists, each with its reason, and a switch to turn them off
- My List, favorites and history, saved in your browser, or in an account that follows you to other browsers

## Start on Windows

**Without typing:** double-click `Start MOVhous.bat`. It starts the database and the site, and opens the browser; when the site runs already, it only opens it. `Stop MOVhous.bat` stops both and keeps all data. Other programs are left alone. Step 3 and 4 below, the token, are needed once.

You need **Node.js 22 or newer** (the LTS installer from [nodejs.org](https://nodejs.org)). Check it in PowerShell with `node -v`.

1. Open PowerShell in this folder: in File Explorer, type `powershell` in the address bar and press Enter.
2. Install the packages:
   ```powershell
   npm install
   ```
3. Create your settings file, once. This keeps an existing one, so it never erases your token:
   ```powershell
   if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
   notepad .env.local
   ```
4. Paste your TMDB token after `TMDB_ACCESS_TOKEN=`, then save. See the next section to get one.
5. Start the site:
   ```powershell
   npm run dev
   ```
6. Open <http://localhost:3000>. To confirm the live connection, open <http://localhost:3000/api/health>. It answers `{"tmdb":"connected", ...}`.

If PowerShell says that running scripts is disabled, use `npm.cmd` instead of `npm`, or use Command Prompt.

On macOS and Linux the steps are the same, with `cp -n .env.example .env.local`.

## Get a TMDB token

1. Create a free account at [themoviedb.org](https://www.themoviedb.org/signup) and confirm your email address.
2. Open [Settings, then API](https://www.themoviedb.org/settings/api) and request a key. TMDB is free for non-commercial use with attribution. Commercial use needs an agreement with TMDB.
3. Copy the **API Read Access Token**. It is the long one that starts with `eyJ`.
4. Put it in `.env.local`, never in a file that Git tracks, then restart the server.

The token is only read on the server. The browser never receives it, and a test checks that.

## Accounts (optional)

Accounts are kept in a PostgreSQL database that runs in a Docker container on this computer. Without it the site works as before, and lists stay in the browser.

1. Install and start [Docker Desktop](https://www.docker.com/products/docker-desktop/).
2. Start the database. The first time, this downloads PostgreSQL, invents a long password and writes it to two files that Git ignores (`db/.password` and `.env.development.local`):
   ```powershell
   npm run db:up
   ```
3. Start the site with `npm run dev`.

The container starts again by itself whenever Docker Desktop runs. The data is in the Docker volume `rideau-db`, which stays when the container is stopped or replaced. Deleting that volume deletes every account.

**Forgotten passwords.** The site sends a link that works once, for 30 minutes. While developing, without a mail server, the link appears in the terminal of `npm run dev`. A public site needs `SITE_URL`, `SMTP_HOST` and `MAIL_FROM` (see `.env.example`); without them it says that password reset is not available.

**Copies.** `npm run db:up` makes a copy when the last one is older than a day, `npm run db:backup` makes one at once. Each is read back before it counts, and the 14 newest are kept in `%LOCALAPPDATA%\MOVhous\backups`, outside OneDrive (`RIDEAU_BACKUP_DIR` names another folder). They hold the accounts, so treat them as private. To look into a copy without touching the site's data, put it in a new database: `npm run db:restore -- --into look_inside`. `npm run db:restore` replaces the real data with the newest copy, or with the one you name, after you type `restore`.

## On a phone

The same address has a phone design: a bar at the bottom, sheets that are pulled down to close, and two taps at a side of a film to jump ten seconds.

`npm run phone` serves the site to phones on the same Wi-Fi and prints the address to open. End `npm run dev` first, because a project runs one development server at a time. Everyone on that network can open the site while it runs. If the phone cannot reach it, the Windows firewall is probably blocking Node.js.

Installing the site on a home screen needs https, so on the home network it opens in the phone's browser only. Nothing sent over the home network is encrypted there, passwords included, so use a password that you have nowhere else. A built site (`npm run build` and `npm run start`) sends its login cookie over https only.

## Settings

| Variable | Needed | What it does |
| --- | --- | --- |
| `TMDB_ACCESS_TOKEN` | Yes | TMDB API Read Access Token |
| `TMDB_API_KEY` | No | Shorter TMDB key, used only when the token is empty |
| `DATABASE_URL` | For accounts | The PostgreSQL database. `npm run db:up` sets it for development |
| `SITE_URL` | In production | Public address, for social previews, canonical links, the sitemap and links in mails |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | For password reset | The mail server and the sender |
| `PRIVACY_CONTACT` | Before going public | How people reach you about their data, shown on the privacy page |
| `GEMS_MIN_RATING`, `GEMS_MIN_VOTES`, `GEMS_MAX_VOTES`, `GEMS_MAX_POPULARITY`, `GEMS_MAX_POPULARITY_TV` | No | Hidden Gems thresholds (defaults 7.5, 300, 4000, 15 for movies and 40 for series) |

`TMDB_API_BASE_URL` and `TMDB_IMAGE_BASE_URL` exist only so the tests can use a local stand-in. Leave them unset.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with live reload |
| `npm run phone` | The same, open to phones on the home network |
| `npm run build` then `npm start` | Production build, then run it |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests on desktop and mobile sizes. Run `npm run build` first, and once `npx playwright install chromium`. To use the Chrome you have instead, set `$env:PLAYWRIGHT_CHANNEL = "chrome"`. On a busy computer, add `-- --workers=4` |
| `npm run db:up` | Starts the accounts' database and brings its tables up to date |
| `npm run db:migrate` | Only brings the tables up to date |
| `npm run db:backup`, `npm run db:restore` | Copies the database, and puts a copy back |
| `npm run db:down` | Stops the database and keeps the data |
| `npm run test:db`, `npm run test:accounts` | Tests of the accounts, on the server and in a browser. They need the container and use a separate database, `rideau_test`. The second also needs `npm run build` |
| `npm run check` | Lint, types, unit tests and production build |

The tests need no token and no internet: they use invented titles from `tests/fixtures`, which the site itself never uses.

## More

- [How it is built](docs/ARCHITECTURE.md): structure, rankings, moods, Hidden Gems, caching, design system
- [Watching full films](docs/PLAYBACK.md): how to add a film, licences, subtitles, the player
- [Deployment](docs/DEPLOYMENT.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)

## Credits

This product uses the TMDB API but is not endorsed or certified by TMDB. Data and images come from [TMDB](https://www.themoviedb.org). `public/tmdb.svg` is the logo TMDB approves for attribution; use it unmodified. Streaming availability comes from [JustWatch](https://www.justwatch.com), through TMDB. Trailers are played by YouTube. The full films come from [Wikimedia Commons](https://commons.wikimedia.org) and the [Internet Archive](https://archive.org); each one shows its licence and credit under the player. The typeface is [Archivo](https://github.com/Omnibus-Type/Archivo) (SIL Open Font License).
"# movhous" 
