# Moneta

A responsive personal finance PWA with glass surfaces, dark/light themes, IDR wallets, monthly charts, savings goals, and emailed receipt review.

**Brand:** primary `#E3F54C`, secondary `#FF72AD`, tertiary `#39FFF3`. Body: DM Sans. Headings: Special Gothic Expanded One.

## What is included

- Passwordless email-code sign-in and remembered Supabase sessions.
- Cross-device persistence in Postgres with row-level security for every user-owned table.
- Create/edit/delete income and expenses, search, wallet filters, and monthly reports.
- Bank, cash, and e-wallet accounts; opening balances; paired atomic transfers.
- Savings targets, optional target dates, and atomic contributions.
- Resend inbound webhook with Svix verification, replay protection, conservative IDR parsing, and a review inbox.
- iPhone home screen manifest, PNG/maskable icons, safe-area navigation, and an offline reconnect screen.
- An explicit in-memory demo; demo records never enter your database.
- Database, parser, and signed-webhook tests. Deployment guide: `DEPLOYMENT.md`.

## Run locally

Use Node.js **22.13 or newer** and pnpm **11**. The committed lockfile is authoritative.

```sh
corepack enable
corepack prepare pnpm@11.25.0 --activate
pnpm install --frozen-lockfile
cp .env.example .env.local
# Fill in the public Supabase values before launching.
pnpm dev:next
```

Open `http://localhost:3000`. Without configured credentials you can use **Explore demo**. Changes in the demo reset when it is exited or reloaded.

```sh
pnpm typecheck
pnpm test
pnpm build:static
```

`build:static` produces `out/`. Any HTTPS static host can serve it. Use the included `netlify.toml`, or follow the Vercel/Cloudflare instructions in `DEPLOYMENT.md`. Public environment values are compiled into the browser bundle: set them before the build, and rebuild after changing them.

`pnpm dev` and `pnpm build` are also available as aliases.

## Financial behavior

- All amounts are whole IDR; there is no FX conversion or multi-currency aggregation.
- Wallet balance = opening balance + all income − all expenses ± wallet transfers.
- The month selector affects income, expenses, charts, and transaction lists. Total wallet balance remains all-time.
- “Left to save” = income − expenses for the selected month. This is a cash-flow figure, not a bank-reconciled balance.
- Transfers are created/deleted as pairs and excluded from income/expense reporting. The app permits negative wallet balances so historical entries and overdrafts can be represented.
- Goal savings are amounts you have already earmarked. Contributions do not move wallet funds or create expenses. Contributions cannot exceed the target.
- Wallet deletion is blocked if it has transactions. Delete the relevant entries first if removal is intentional.
- Receipt approval creates an expense and marks the receipt approved in one database transaction. It cannot be approved twice. Deleting that expense does not automatically reopen the receipt.
- Separate forwarded copies of the same purchase have separate email IDs and can enter the inbox separately. Review these before approving; only provider retries of the same email ID are automatically deduplicated.

## Email ingestion scope

This app receives receipts through forwarding to an address associated with your account. It does **not** log into Gmail, read an entire mailbox, or connect to a bank API. You choose which emails are forwarded.

The parser extracts a single, labelled IDR/Rp total and suggests a merchant. It accepts explicit `Date: YYYY-MM-DD` or `Tanggal: YYYY-MM-DD`; otherwise it defaults to the receipt arrival date in Jakarta. Unclear amounts remain blank for manual input. The parser does not use an LLM or send your financial data to one.

All receipt suggestions require review. PDF attachments, image-only receipts, bank-specific layouts, refund classification, and non-IDR totals are not automatically extracted. Check against the original message. No external HTML, links, or attachments execute inside the app.

## PWA and sessions

On iPhone, open the deployed HTTPS URL in Safari → Share → **Add to Home Screen**. If shown, enable **Open as Web App**. Open the home screen icon and sign in once there. Safari and the installed app can have separate session storage.

Supabase refreshes the stored session while it remains valid. Signing out, clearing website data, account revocation, or project session policies can require a new sign-in. Financial data is fetched online; there is no offline editing or private-data cache. The service worker caches only the public offline message.

Fonts load from Google Fonts with a local sans-serif fallback if unavailable.

## Layout and accessibility

The interface uses labelled forms, keyboard-accessible Radix dialogs/selects/tabs, visible focus rings, reduced-motion support, and responsive desktop/mobile layouts. Charts have tooltips and textual transaction/category context. Navigation moves to a glass bottom bar on phones; Settings is accessible through the profile button at the top.

## Project structure

```text
app/                         UI and shared styles
lib/moneta/                  Supabase client and finance calculations
components/ui/               Reused UI primitives
public/                      PWA manifest, offline page, icons
supabase/migrations/         Postgres schema, RLS policies, atomic RPCs
supabase/functions/          Signed inbound email handler and parser
tests/                       Executable validation
DEPLOYMENT.md                Setup and deployment sequence
```

Database backups, email-provider billing, sign-in SMTP deliverability, and hosted service settings are managed in your Supabase/Resend accounts.
