# Deployment

Two things get deployed, on completely different rails.

| | Extension | Web platform |
|---|---|---|
| Target | Chrome Web Store | Vercel |
| Cadence | Weeks — every push costs a review | Continuous |
| Rollback | Re-publish a previous version | Instant, via Vercel |
| Users update | Automatically, within ~24h | On next page load |

**The extension is the slow half. Design the API so it never needs the extension to ship
in lockstep.**

---

## Extension

See [publishing.md](publishing.md) for the full store process.

```bash
npm run verify     # typecheck + test + build
npm run package    # -> release/referral-sidekick-<version>.zip
```

Release steps:

1. Bump `version` in `package.json` (the manifest inherits it at build time).
2. Add a [CHANGELOG.md](../CHANGELOG.md) entry.
3. `npm run verify`, then walk the [manual QA checklist](testing.md#manual-qa-checklist).
4. `npm run package`.
5. Upload, update the listing if anything user-facing changed, submit.
6. Tag the release: `git tag v1.0.0 && git push --tags`.

**Rollback** means publishing a *new higher version* containing the old code. There is no
"revert" button, and a version number can never be reused. Keep the previous ZIP.

---

## Web platform

**Status: proposed.** Build order is in
[web-platform.md](web-platform.md#build-order).

### Environments

| Environment | Branch | Database | Stripe |
|---|---|---|---|
| Production | `main` | Neon `main` | Live keys |
| Preview | any PR | Neon branch | Test keys |
| Local | — | Local Postgres or a Neon branch | Test keys |

Neon's database branching gives every preview deployment a real database seeded from
production's schema without production's data. Use it — a shared staging database that
everyone corrupts is worse than no staging at all.

### Environment variables

```bash
DATABASE_URL=postgresql://…              # Neon pooled connection string
DIRECT_URL=postgresql://…                # unpooled, for migrations

AUTH_SECRET=                             # openssl rand -base64 32
AUTH_URL=https://app.example.com
AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=

STRIPE_SECRET_KEY=sk_live_…
STRIPE_WEBHOOK_SECRET=whsec_…
STRIPE_PRICE_ID_MONTHLY=price_…
STRIPE_PRICE_ID_ANNUAL=price_…

RESEND_API_KEY=
APP_URL=https://app.example.com
```

Set them per-environment in the Vercel dashboard. Never commit a `.env` with live keys;
keep a committed `.env.example` with empty values so the required set is discoverable.

### First deploy

```bash
# 1. Database
#    Create a Neon project, copy both connection strings.

# 2. Schema
npx drizzle-kit generate     # writes SQL migrations from the schema
npx drizzle-kit migrate      # applies them via DIRECT_URL

# 3. Vercel
vercel link
vercel env pull .env.local   # sanity check what is set
vercel --prod
```

### Google OAuth

1. Google Cloud Console → APIs & Services → Credentials → OAuth client ID → Web
   application.
2. Authorised redirect URI: `https://app.example.com/api/auth/callback/google`.
3. Add the preview and `http://localhost:3000` URIs too, or preview auth will not work.
4. Configure the consent screen. Publishing it out of "testing" mode is required before
   users outside your own account can sign in.

### Stripe

1. Create the product and both prices (monthly, annual) in the Stripe dashboard.
2. Add a webhook endpoint at `https://app.example.com/api/stripe/webhook` subscribed to
   `checkout.session.completed`, `customer.subscription.updated`,
   `customer.subscription.deleted`.
3. Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
4. Enable the Customer Portal in Stripe settings — cancellation flows through it, so
   skipping this means fielding cancellation emails by hand.
5. Test locally: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.

Verify the signature on every webhook request and dedupe on the Stripe event ID. Stripe
retries on any non-2xx, so a non-idempotent handler will double-apply.

### Migrations

Deploy order matters, because the extension updates on Google's schedule, not yours:

1. **Additive changes only, in their own deploy.** New nullable columns, new tables.
2. Deploy the code that writes them.
3. Only once every client has migrated — weeks later — remove anything.

Never ship a migration that drops or renames a column in the same deploy as the code that
stops using it. Extension versions in the wild lag by days at minimum, and a user who
disabled auto-update lags indefinitely.

**Always version the API path** (`/api/v1/…`). When the shape has to change, add `/v2` and
keep `/v1` alive for at least one full release cycle. Breaking `/v1` breaks every extension
that has not updated yet, and you cannot force them to.

### Health checks and monitoring

Expose `/api/v1/health` returning `{ status, version, database: "ok" }` with a real query
against the database — a health check that does not touch its dependencies reports green
through an outage.

Worth having from day one:

- Uptime check on `/api/v1/health` (Better Stack, Cronitor, or equivalent).
- Vercel's built-in function logs and error rate.
- Sentry for exceptions, with PII scrubbing on — this app handles third-party names.
- A Stripe webhook failure alert. Silent webhook failures mean paying users on the free
  tier, and you find out from an angry email.

### Backups

Neon has point-in-time restore; confirm the retention window matches what you would need
(7 days is the usual free-tier default and is thin for a paid product).

**Test a restore before you need one.** An untested backup is a hypothesis.

### Scheduled jobs

Vercel Cron in `vercel.json`:

| Job | Schedule | Purpose |
|---|---|---|
| Purge tombstones older than 90 days | daily | Keeps sync payloads small |
| Follow-up reminder emails | daily | The paid feature people actually renew for |
| Reconcile subscriptions against Stripe | daily | Catches missed webhooks |

That last one is not optional. Webhooks get missed; a daily reconcile is what stops a
missed event from quietly downgrading a paying customer.

### Rollback

```bash
vercel rollback              # instant, previous deployment
```

If a bad **migration** shipped, code rollback is not enough — the schema moved. This is why
migrations must be additive: an additive migration is safe to leave in place while you roll
the code back. A destructive one is not, and recovering means a point-in-time restore with
data loss between the restore point and now.

### Custom domain

Add it in Vercel, point the DNS, let Vercel issue the certificate. Then update `AUTH_URL`,
`APP_URL`, the Google redirect URI, and the Stripe webhook endpoint. Forgetting the OAuth
redirect URI is the classic one — sign-in breaks for everybody the moment the domain
changes.
