# Deployment

Run `npm run check` first. It must pass.

## Vercel

1. Put the project in a Git repository. `.env.local` is ignored, so your token stays out of it.
2. At [vercel.com/new](https://vercel.com/new), import the repository. The defaults are right for Next.js.
3. Add the environment variables `TMDB_ACCESS_TOKEN` and `SITE_URL` (for example `https://your-site.example`, no slash at the end).
4. Deploy.

## Your own server

Any machine with Node.js 22 or newer:

```bash
npm ci
npm run build
npm start -- -p 3000
```

Set `TMDB_ACCESS_TOKEN` and `SITE_URL` in the server's environment. Put a reverse proxy with HTTPS in front, and let it pass responses through without buffering so sections can appear as they load. Copying a link with the Share button also needs HTTPS.

With several instances, each keeps its own cache unless you configure a shared Next.js cache handler.

## Before going public

- Set `PRIVACY_CONTACT` (without it, the privacy page has no "Contact" part), and read `/en/privacy` and `/ar/privacy`: they describe what the code does. Change the texts when you change the code, and add what your host keeps, such as access logs.
- Set `SITE_URL`, `SMTP_HOST`, `MAIL_FROM` and, if your mail service asks for them, `SMTP_PORT`, `SMTP_USER` and `SMTP_PASSWORD`. Then try "Forgot password?" once with your own account.
- "Continue with Google" works once `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set. `.env.example` says how to make them. The address to enter at Google is `SITE_URL` followed by `/api/account/google/callback`. Without them the button says "Soon", as the Apple one always does.
- `npm run setup:keys` asks for a Gmail address with an app password, the contact address and the Google keys, tries the mail account, and stores them at Vercel. Each part can be skipped.
- `ALERT_EMAIL` gets a message when something breaks (`src/backend/alert.ts`). It cannot tell that the whole site is down.
- `vercel.json` keeps the server in London (`lhr1`), next to the database. Change both together.
- After an update, run `npm run db:migrate`. Accounts show as unavailable until the newest tables are there.
- `npm run db:public` does the next step and the migrations in one go, and stores the address at Vercel. It asks for the address of the owner, and keeps it nowhere.
- Give the public site a database user that can only read and write rows: run `db/site-role.sql` once, after the migrations, and use that user in `DATABASE_URL`. Migrations still run as the owner. At Neon, copy the address with "Connection pooling" off: the site sends a time limit when it connects, which a pooled address can refuse.
- `npm run db:backup` works with the Docker container of this project. For a hosted database, use the copies of its provider.

## After deploying

- `/api/health` answers `"tmdb":"connected"`
- the homepage shows titles, and a trailer plays
- `/sitemap.xml` shows your real address, not `localhost`
- a shared link shows its picture and title

TMDB is free for non-commercial use. Showing ads or charging counts as commercial and needs an agreement with TMDB first. Keep the attribution in the footer and on the About page.
