# BuildDiary

Our G+1 house build in Warangal, in one app for phone and desktop: daily updates with photos, workers' in/out times, bills read by AI, dealer accounts (khata) with credit, part payments and returns, permissions, builder quotes compared line by line, purchases, the home loan, and an AI helper on the web and on Telegram. Telugu and English.

Plan and UI prototype: [docs/plan.html](docs/plan.html), [docs/mobile-app.html](docs/mobile-app.html). Android + iOS app and PWA plan: [docs/mobile-native-plan.html](docs/mobile-native-plan.html).

## Run it on your computer

Needs Node 22+ and pnpm.

```bash
pnpm install
pnpm db:migrate
pnpm db:seed            # stages, permit checklist, Quote A and Quote B (46 lines each)
pnpm dev                # http://localhost:3000
```

The first visit asks you to create the owner account. Everything is stored in `.data/` at the repo root: `site.db` (SQLite), `uploads/` and `app-secret`. It is git-ignored, so back it up.

To try the app with sample data, run `pnpm --filter @site/db exec tsx src/seed.ts --demo` on an **empty** database instead. It adds sample dealers, bills, workers and two sign-ins you can use to compare roles. The sign-ins are listed at the bottom of `packages/db/src/seed.ts`. Never run `--demo` against the real database.

Checks: `pnpm typecheck`, `pnpm test`, `pnpm build`.

**Mobile app** (`apps/mobile`, Expo): `cd apps/mobile && pnpm exec expo run:ios` (or `run:android`) builds and installs a development build, then `pnpm start` serves it. On macOS, set `LANG=en_US.UTF-8` first or CocoaPods fails. Expo Go does not work: the app uses Bluetooth (site beacon), which needs a development build. In development the app talks to `http://<your computer>:3000`; set `EXPO_PUBLIC_API_URL` for a deployed server, or change it on the sign-in screen.

What the app adds over the web: camera photos and videos tagged with location, an offline outbox (everything saved on the phone first and sent when online, never twice), attendance with proof from the site beacon or GPS, push alerts, an Excel editor, compass, spirit level and a measurement log. Payments are online only on purpose.

**PWA:** the web app installs from More → Install app (Android/desktop) or Share → Add to Home Screen (iPhone), has an offline page and Web Push alerts (keys made on first use, or set `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`).

**Site boards (ESP32):** see [apps/firmware](apps/firmware/README.md). Settings → Site devices gives each board a key.

## How it is organised

```
apps/web            Next.js 16 app (UI + server actions + API routes)
  app/app/*         one folder per screen: daily, workers, money, bills, docs, permits, quotes, purchases, loan, agent, settings…
  app/api/          files (signed-in only), telegram (webhook), cron/[job] (evening summary, device watch)
  app/api/v1/       JSON API for the phone app (Bearer token) and the PWA (cookie): lib/api.ts adds sign-in, permission, errors, Idempotency-Key
  lib/site.ts       the shared commands (daily, attendance, problems, purchases, measurements) used by server actions and the API
  lib/nav.ts        every screen, once: adding a screen = one line here + its folder
  lib/agent-tools   the AI helper's tools; each has a permission, so the helper only sees what the person may see
  proxy.ts          sends signed-out visitors to /login (every page still checks on the server)
apps/mobile         Expo (React Native) app for Android and iOS; screens in src/app (Expo Router), outbox/push/beacon in src/lib
apps/firmware       ESP32 sketches: site watcher (power/internet/camera heartbeat, snapshots) and Bluetooth beacon
packages/shared     pure TypeScript used by web and app: permissions (roles, "hide money"), money maths, formatting, folders, zod input schemas
packages/i18n       English/Telugu dictionary
packages/db         Drizzle schema, migrations, seed (SQLite locally, Turso on Vercel)
packages/ai         OpenRouter client, agent loop with tools, document reader (bills, permits, handwritten quotes), voice transcription
```

**Adding a feature:** a table in `packages/db/src/schema.ts` → `pnpm db:generate` → a folder in `apps/web/app/app/<name>` → one line in `lib/nav.ts` → optional AI tools in `lib/agent-tools.ts`.

**Roles:** owner, family, site engineer, mastri, mason, watchman, relative (viewer). The owner sets each person's role in Settings → People and can turn on *Hide money* (no ₹ anywhere, including the AI helper and Telegram) and *Uploads need review* (their uploads wait in the Inbox).

**Bills:** photograph a bill → the AI reads dealer, bill number, date, items and total → a family member checks it on the review screen → saving creates the bill, its lines and the dealer's khata entries in one step. It warns when the lines don't add up to the total and blocks saving the same dealer's bill number twice.

## AI and Telegram

- Settings → AI: paste an OpenRouter key and choose models. The defaults are `anthropic/claude-haiku-5.5` (chat), `anthropic/claude-sonnet-5.5` (reading bills) and `google/gemini-3.8-flash` (Telugu voice notes). Keys are stored encrypted with `APP_SECRET`. The optional web search switch lets the helper look up current market prices.
- Settings → Telegram: create a bot with @BotFather and paste its token. This needs an https address, so it works after deploying. Each person then opens More → Connect Telegram and sends `/link 123456` to the bot. The bot handles `/today`, `/dues`, questions, photos (write "bill" in the caption to have it read as a bill) and voice notes.
- Every evening at 7 pm IST, Vercel Cron sends the day's summary to linked owner, family and engineer accounts.

## Deploy on Vercel

1. Create a Turso database: `turso db create build-diary`. Get its URL and a **database** token (`turso db tokens create build-diary`), not a platform API token.
2. Create a private Backblaze B2 bucket and an application key restricted to it (Read and Write). The master key does not work with the S3 API.
3. Import this repo in Vercel and set **Root Directory = `apps/web`**. Vercel detects Turborepo and pnpm.
4. Add the environment variables from [.env.example](.env.example).
5. Run the migrations against Turso once, from your computer:
   ```bash
   DATABASE_URL=libsql://… DATABASE_AUTH_TOKEN=… pnpm db:migrate
   DATABASE_URL=libsql://… DATABASE_AUTH_TOKEN=… pnpm db:seed
   ```
6. Set `SETUP_CODE` in Vercel (any long random text). Open the site, enter that code to create the owner account, then connect the Telegram bot in Settings.
7. Alerts for site boards: Vercel Hobby runs cron only once a day, so add a free [cron-job.org](https://cron-job.org) job calling `https://<site>/api/cron/watch` every 5 minutes with header `Authorization: Bearer <CRON_SECRET>`.

## Built without extra frameworks (on purpose)

Auth, the OpenRouter client, the Telegram client and translations are small files in this repo, not libraries:

- **Auth:** scrypt hashes, database sessions and lockout after 5 wrong tries; phone + PIN for site workers.
- **OpenRouter client:** plain `fetch`.
- **Telegram client:** plain `fetch`.
- **Translations:** a simple dictionary.

This means fewer moving parts and no version churn. Swap any of them in later if you need more.

## House plan & material estimate

`scripts/house_estimate.py` holds the rooms, doors, windows and material quantities read from the architect's drawing (ground floor as stilt, first floor 2BHK + 1BHK). Running `python3 scripts/house_estimate.py` (needs `openpyxl`) writes `apps/web/lib/house/estimate.json` for the app (House plan, Materials & cost, Quote request) and `house-estimate.xlsx` (amounts are Excel formulas, so you can change rates there). Edit the script, not the JSON.
