# Moneta validation

Verified on 3 October 2026.

| Check | Result |
| --- | --- |
| Fresh, frozen-lockfile dependency installation for the portable source folder | Passed |
| Next.js production static export | Passed |
| TypeScript | Passed |
| Database integration test | Passed |
| Finance calculation tests | 2 passed |
| Receipt parser tests | 5 passed |
| Signed webhook integration test | Passed |
| Demo DOM interaction test | Passed |

10 tests passed in total. The DOM test exercises wallet creation, an expense, goal creation/contribution, wallet transfer, receipt approval, theme switching, and sign-out. PGlite tests run the actual migration and SQL functions with isolated authenticated roles.

Cloud Supabase Auth delivery, live Resend DNS/webhooks, browser viewport rendering, WebMCP registration, and real iPhone home screen installation were not verified. No live service credentials were provided. See `DEPLOYMENT.md` for the live verification sequence.

`static-preview/` is deliberately built without Supabase credentials. Its Explore demo button uses ephemeral sample records. The production app must be rebuilt with your public environment variables.
