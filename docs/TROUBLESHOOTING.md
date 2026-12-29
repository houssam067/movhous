# Troubleshooting

**"Connect TMDB to raise the curtain"**
The server has no credential. Check that the file is called `.env.local` and not `.env.local.txt` (in File Explorer, turn on View, Show, File name extensions), that it sits next to `package.json`, and restart the server.

**"TMDB refused the credential"**
Use the long *API Read Access Token* in `TMDB_ACCESS_TOKEN`. The short key belongs in `TMDB_API_KEY`. Remove spaces and quotation marks.

**"This page did not load"**
TMDB did not answer. Open `/api/health`: `unavailable` means a network problem, `rate-limited` means too many requests. Some networks and countries block `api.themoviedb.org`. Try another connection.

**Posters are missing everywhere**
Your network or an extension blocks `image.tmdb.org`. A curtain on a single title means TMDB has no poster for it.

**The trailer does not load**
An ad blocker or a school or company network may block YouTube. If only one video fails, its owner blocked embedding: choose another, or open it on YouTube.

**`npm` cannot be loaded because running scripts is disabled**
Use `npm.cmd install` and `npm.cmd run dev`, or use Command Prompt.

**Port 3000 is in use**
`npm run dev -- -p 3001`

**Install errors about the Node.js version**
`node -v` must show 22 or newer.

**Slow or locked files on Windows**
Keep the project outside OneDrive, for example in `C:\dev\rideau`. OneDrive tries to sync `node_modules` and `.next`.

**Changes to a mood, a threshold or a token do not show**
Stop the server, delete the `.next` folder, and start again.
