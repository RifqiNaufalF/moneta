# Deploy Moneta

The source is prepared for HTTPS deployment. Cloud authentication, database sync, and email ingestion require your own Supabase and Resend accounts. The bundled demo works without those credentials.

## 1. Create the database and authentication project

1. Create a Supabase project. Pick a nearby region, for example Singapore.
2. In **SQL Editor**, run the entire file `supabase/migrations/202610030001_moneta.sql` once. Alternatively, link Supabase CLI to your project and run `supabase db push`.
3. In Authentication, enable the **Email** provider. Disable anonymous sign-ins.
4. Set the **Site URL** to your future HTTPS app URL and allow that URL as a redirect URL. Add `http://localhost:3000` while developing.
5. Set the **Magic Link** email template to display the OTP token; the UI expects a code. For example:

```html
<h2>Sign in to Moneta</h2>
<p>Your sign-in code is: <strong>{{ .Token }}</strong></p>
<p>Enter this code in Moneta. If you did not request it, ignore this email.</p>
```

6. Configure custom SMTP for reliable production delivery. Supabase's default email service has delivery and rate limits; do not depend on it for a public launch. Choose an OTP expiry and session policy appropriate to your usage.
7. Copy the project URL and publishable/legacy anon key. Never copy the service-role/secret key into frontend environment variables.
8. For your personal tracker, keep signups enabled long enough to sign in with your email once, then disable **Allow new users to sign up**. Existing users can continue to request codes.

The migration also creates profiles for existing auth users. Database tables are empty initially: use **Add wallet**, enter an opening balance, then add transactions/goals. No sample data is inserted into the live account.

## 2. Configure frontend environment variables

Copy `.env.example` to `.env.local` locally. Configure the same values in your hosting provider **before** building:

| Variable | Value | Visibility |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project HTTPS URL | Public |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable or legacy anon key | Public, limited by RLS |
| `NEXT_PUBLIC_RECEIVING_DOMAIN` | Resend receiving domain, e.g. `receipts.your-domain.com` | Public; optional until email setup |

A key named `NEXT_PUBLIC_*` ships to the browser. Do not put `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, or webhook secrets here.

## 3. Deploy the frontend

Use Node.js 22 or 24 and pnpm 11.25.0. The app has no Next.js server requirement; it exports static files.

### Vercel

1. Put the source folder in your Git repository and import it into Vercel.
2. Set **Framework Preset** to **Other** (static deployment).
3. Set install command: `corepack enable && corepack prepare pnpm@11.25.0 --activate && pnpm install --frozen-lockfile`.
4. Set build command: `pnpm build:static`.
5. Set output directory: `out`.
6. Set the public environment variables above and deploy.
7. Use the resulting HTTPS URL in Supabase Auth Site URL/redirect settings.

### Netlify

The included `netlify.toml` sets the build command and output directory. Set the environment variables in Netlify, connect the repository, and deploy. Public assets include `_headers` for security headers and service-worker cache control.

### Cloudflare Pages or another static host

Install with `pnpm install --frozen-lockfile`, build with `pnpm build:static`, and publish the **contents** of `out/`. Cloudflare Pages can use these commands directly. Keep `sw.js` uncached (or `Cache-Control: no-cache`) and serve over HTTPS. Check that root URLs for `/icons/`, `/manifest.webmanifest`, and `/sw.js` resolve. Subdirectory deployments are not configured by default.

### Prebuilt static preview

`static-preview/` in the downloadable package is a build with **no credentials**, for exploring the UI in demo mode. It is not connected to your live database. **Rebuild from source with your environment values for the live version.** Do not open its HTML with `file://`; serve the directory from an HTTP/HTTPS host.

## 4. Enable emailed receipts

You can start using wallets and transactions before this step.

1. In Resend, configure an inbound receiving domain/subdomain. A subdomain such as `receipts.your-domain.com` avoids changing MX records for your regular mailbox. Use the DNS records provided by Resend. Its managed receiving domain can also be used if it supports the required tokenized addresses.
2. Use the same domain for frontend `NEXT_PUBLIC_RECEIVING_DOMAIN` and backend `RECEIVING_DOMAIN`.
3. Install/sign in to Supabase CLI, then link your Supabase project:

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
```

4. Copy `supabase/secrets.example` to `supabase/secrets.local`. Fill in a Resend API key with permission to retrieve received emails and your receiving domain. Keep this file out of Git.
5. Deploy the function (JWT validation is disabled in config because this endpoint uses Svix signature verification):

```sh
supabase functions deploy email-ingest --no-verify-jwt
```

6. In Resend Webhooks, register this endpoint:

```text
https://YOUR_PROJECT_REF.supabase.co/functions/v1/email-ingest
```

Subscribe to **email.received**. Copy the signing secret (`whsec_...`) into `supabase/secrets.local`.

7. Apply the secrets:

```sh
supabase secrets set --env-file supabase/secrets.local
```

Hosted Supabase Edge Functions supply `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` automatically. These values are used only inside the function. If an event failed before the signing secret was installed, replay it from Resend after configuration.

8. In Moneta, sign in and open **Email inbox**. Copy your per-account address, for example `receipts+ACCOUNT_TOKEN@receipts.your-domain.com`.
9. Forward a test email to that exact address:

```text
Merchant: Test cafe
Total paid: Rp45.000
Date: 2026-10-03
```

10. Refresh the inbox. Verify the suggested amount/date/merchant, select a wallet, and approve. The expense should appear once and reduce that wallet's balance by Rp45.000.
11. Replay the **same** Resend event. It should not create another receipt or reset the approved one. A newly forwarded email is a new email ID and needs duplicate-purchase review.
12. Set up narrow forwarding rules in your email provider for the receipt senders you want. If your provider requires address verification, its message will appear in the review inbox; read the plain text and follow the verification instructions from your original email/provider. Do not approve verification emails as expenses.

The tokenized address routes to your account. Keep it private. Sender addresses and subjects never determine which user's data is written. Email suggestions cannot change balances until you approve them. No Gmail OAuth integration is included.

## 5. iPhone installation

Open the live HTTPS URL in Safari → Share → **Add to Home Screen** → **Add**. Enable “Open as Web App” if that option is shown. Open the icon and request your sign-in code there. The app remembers that session while Supabase and iOS retain it.

## 6. Verify the live setup

- Request and verify a sign-in code; reload and reopen the installed app without re-entering it.
- Add wallets and a transaction; sign in with the same account on a second device and confirm the saved data.
- Switch months and confirm the charts/list change while total wallet balance stays all-time.
- Transfer between two wallets; confirm two entries and unchanged income/expense totals.
- Add a goal and contribution; confirm the target progress changes without debiting a wallet.
- Forward and review a receipt; replay its webhook to confirm it stays a single expense.
- Sign in with another test user and confirm they cannot see your records.
- Check mobile layout, light/dark mode, focus behavior, and Add to Home Screen on a real iPhone.
- Disconnect internet: new navigations show a reconnect screen; existing input must not silently save.

## Validation performed in the authoring environment

- Production Next.js static compilation and TypeScript checks.
- Postgres schema/RLS/RPC integration tests in PGlite, including cross-user access denial, transfer invariants, receipt approval rollback/replay, and goal contribution limits.
- Conservative receipt-format parser tests and signed webhook integration test using mocked Supabase/Resend HTTP responses.
- DOM interaction checks for the demo journeys (results recorded in `VALIDATION.md`).

Actual Supabase login/email delivery and Resend DNS/webhook delivery are configuration-dependent and require the live verification above. No credentials were supplied. Browser viewport rendering and real iPhone installation have not been verified in the authoring environment.

## Official references

- [Supabase email OTP](https://supabase.com/docs/reference/javascript/auth-signinwithotp)
- [Supabase user sessions](https://supabase.com/docs/guides/auth/sessions)
- [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Resend received-email event](https://resend.com/docs/webhooks/emails/received)
- [Resend received-email retrieval](https://resend.com/docs/api-reference/emails/retrieve-received-email)
- [Resend webhook verification](https://resend.com/docs/webhooks/verify-webhooks-requests)
