# Web platform architecture

**Status: proposed. Nothing here is built.** This is the design for the phase-3 paid sync
service described in [roadmap.md](roadmap.md).

## What it is for

The extension is deliberately local-only, which costs the user three things:

1. **One device.** Templates on the laptop are not on the desktop.
2. **No history.** Uninstall or clear browser data and the record is gone.
3. **No overview.** A popup is the wrong surface for "how is my search actually going?"

The platform fixes those three. It does **not** move the outreach workflow off the
extension — copying and pasting stays local. The web app is a mirror and a dashboard.

## Guiding decisions

**The extension stays fully functional without an account.** Free users get every local
feature. If sync is down, the extension works. This constrains the design — the API is
additive, never load-bearing — and it is also the competitive position: rivals' free tiers
are generous, so a crippled free tier loses.

**The server never touches LinkedIn.** No server-side scraping, no stored credentials, no
API calls to LinkedIn. The server sees only records the extension already produced locally.
This keeps the compliance posture from [compliance.md](compliance.md) intact and keeps the
service off LinkedIn's radar entirely.

**Sync is opt-in and reversible.** Off by default. Disconnecting deletes server-side data.

## Stack

| Layer | Choice | Why |
|---|---|---|
| Web app + API | **Next.js 15 (App Router), TypeScript** | One deployable for marketing site, dashboard, and API. Shares types with the extension. |
| Hosting | **Vercel** | Zero-config for Next.js. Free tier covers early usage. |
| Database | **Postgres (Neon)** | Relational data, serverless-friendly pooling, generous free tier. |
| ORM | **Drizzle** | Typed schema, SQL-shaped migrations, small enough to reason about. |
| Auth | **Auth.js with Google OAuth** | The users already have Google accounts. No password storage, no reset flow, no breach surface. |
| Billing | **Stripe Checkout + Customer Portal** | Hosted checkout means no card data ever reaches the server. The portal handles cancellation and receipts. |
| Email | **Resend** | Follow-up reminders and receipts. |

Deliberately absent: Redis, a queue, a separate API service, Kubernetes. At this scale they
are cost without benefit. Add them when a measurement says to.

## Data model

```sql
users
  id            uuid pk
  email         text unique not null
  name          text
  created_at    timestamptz not null default now()

subscriptions
  id                      uuid pk
  user_id                 uuid not null references users(id) on delete cascade
  stripe_customer_id      text not null
  stripe_subscription_id  text
  status                  text not null   -- active | trialing | past_due | canceled
  current_period_end      timestamptz
  updated_at              timestamptz not null default now()

devices
  id            uuid pk
  user_id       uuid not null references users(id) on delete cascade
  label         text                       -- "Chrome on MacBook"
  token_hash    text not null unique       -- sha256 of the API token
  last_seen_at  timestamptz
  created_at    timestamptz not null default now()

templates
  id            uuid pk
  user_id       uuid not null references users(id) on delete cascade
  client_id     text not null              -- the extension's local id
  label         text not null
  category      text not null
  body          text not null
  updated_at    timestamptz not null
  deleted_at    timestamptz
  unique (user_id, client_id)

jobs
  id            uuid pk
  user_id       uuid not null references users(id) on delete cascade
  client_id     text not null
  company_name  text not null
  job_title     text not null
  job_link      text not null
  status        text not null default 'saved'
  applied_at    timestamptz
  updated_at    timestamptz not null
  deleted_at    timestamptz
  unique (user_id, client_id)

outreach
  id             uuid pk
  user_id        uuid not null references users(id) on delete cascade
  client_id      text not null
  person_name    text not null
  profile_url    text
  company_name   text
  job_client_id  text
  template_id    text
  stage          text not null              -- invited | accepted | messaged | replied | closed
  invited_at     timestamptz
  accepted_at    timestamptz
  messaged_at    timestamptz
  notes          text
  updated_at     timestamptz not null
  deleted_at     timestamptz
  unique (user_id, client_id)

create index on outreach (user_id, stage);
create index on outreach (user_id, updated_at);
```

Two decisions worth flagging:

**`client_id` is the extension's local ID, unique per user.** The extension generates IDs
offline and cannot wait for a server round trip. The server treats `(user_id, client_id)`
as the natural key and keeps its own `uuid` as the surrogate.

**Deletes are soft.** A row deleted on one device must propagate as a tombstone to the
others; a hard delete would let the stale device resurrect it on next sync. Purge
tombstones older than 90 days on a cron.

**The profile is not synced.** Phone number, resume link, and email are the most sensitive
data the extension holds and the least valuable to sync — a user sets them up once per
device in under a minute. Not storing them removes an entire class of breach exposure. If
users ask for it later, it should be a separate opt-in with its own disclosure.

## Pairing the extension

The extension is a public client and cannot hold a secret, so no OAuth client secret and no
password entry in the popup. Use a device-code flow:

```
Extension                          Web app                        User
    │                                 │                             │
    │─ POST /api/v1/devices/code ────►│                             │
    │◄─ { code: "WXYZ-1234", ... } ───│                             │
    │                                 │                             │
    │  shows the code + a link        │                             │
    │                                 │◄─ opens link, signs in ─────│
    │                                 │◄─ enters WXYZ-1234 ─────────│
    │                                 │                             │
    │─ POST /api/v1/devices/token ───►│  (polls, ~5s)               │
    │◄─ { token: "rsk_live_…" } ──────│                             │
    │                                 │                             │
    │  stores token in storage.local  │                             │
```

- Codes expire in 10 minutes and are single-use.
- Poll responses are rate-limited.
- The server stores **only a SHA-256 hash** of the token.
- The user can revoke any device from the dashboard; revocation is immediate.

## Sync protocol

Last-write-wins per record on `updated_at`. Not CRDTs — the conflict case (the same
template edited on two devices within one sync window) is rare and low-stakes, and a
merge algorithm here would be complexity nobody asked for.

```http
POST /api/v1/sync
Authorization: Bearer rsk_live_…

{
  "since": "2026-08-20T10:00:00.000Z",
  "changes": {
    "templates": [ { "clientId": "tpl_…", "label": "…", "updatedAt": "…" } ],
    "jobs":      [ … ],
    "outreach":  [ … ]
  }
}
```

```json
{
  "serverTime": "2026-08-23T10:00:05.000Z",
  "changes": {
    "templates": [ … ],
    "jobs":      [ … ],
    "outreach":  [ … ]
  },
  "tombstones": { "templates": ["tpl_…"], "jobs": [], "outreach": [] }
}
```

Rules:

- Push and pull in one round trip; the extension syncs on popup open and after a mutation,
  debounced.
- Records with `updatedAt` older than the server copy are ignored.
- `since` is the client's last successful `serverTime`, never a local clock reading — this
  is what stops clock skew from dropping records.
- A failed sync is a no-op. The extension keeps working offline and retries.
- Free-tier tokens get `403` with a machine-readable `upgrade_required` code; the extension
  shows an upgrade prompt and carries on locally.

## Dashboard

- **Funnel** — invited → accepted → messaged → replied → interview, with conversion rates.
- **Template performance** — reply rate per template. The single most actionable number in
  the product, and impossible to get from the popup alone.
- **Company view** — every person contacted at a company, against the job applied for.
- **Follow-up queue** — accepted but not messaged, and messaged with no reply past N days.
- **Application pipeline** — jobs by status.
- **Export** — CSV of everything.

## Billing

Stripe Checkout for subscribe, Customer Portal for manage and cancel. The webhook handler
listens for `checkout.session.completed`, `customer.subscription.updated`, and
`customer.subscription.deleted`, and writes `subscriptions.status`.

Webhook handling essentials: verify the signature on every request, key on the Stripe event
ID for idempotency (Stripe retries), and treat the database as a cache of Stripe's state
rather than the source of truth. On any ambiguity, re-fetch the subscription from Stripe.

A cancelled subscription downgrades to free — it never deletes data. The extension keeps
every local record; only sync stops.

## Security

- Tokens: 32 bytes of CSPRNG, prefixed `rsk_live_`, stored as SHA-256, shown once.
- Every query filters by `user_id` from the authenticated token. No endpoint accepts a
  user ID from the client.
- Rate limits per token: 60 sync requests/minute, 10 device-code requests/hour.
- Validate every request body with Zod at the route boundary.
- HTTPS only, HSTS on.
- No LinkedIn credentials are ever requested, stored, or transmitted. If a feature seems to
  need them, it is the wrong feature.

## Privacy consequences

This is the part that needs care, not the code.

Turning on sync means the server stores the names of people the user contacted and the
companies they applied to. That is personal data about **third parties who never consented**
— the recipients. It deserves the same seriousness as the user's own data:

- Store the minimum: a name and a profile URL, never a scraped headline, photo, or history.
- Delete on disconnect, in full, immediately.
- Never use this data for anything but showing it back to the user who produced it. No
  aggregate product, no enrichment, no resale — the Chrome Web Store Limited Use policy
  makes this a removal-grade violation, not just bad manners.
- Encrypt at rest (Neon does this) and keep backups on the same deletion schedule.

And the extension-side sequencing from
[roadmap.md](roadmap.md#the-disclosure-problem) is mandatory: privacy policy updated first,
store disclosures updated in the same submission, in-product notice to existing users,
opt-in default off.

## Build order

1. Next.js app, Auth.js with Google, Neon, Drizzle schema, `/api/v1/health`.
2. Device pairing flow end to end, with revocation.
3. `/api/v1/sync` for templates only — the smallest useful vertical slice.
4. Extension sync client behind a feature flag, defaulting off.
5. Jobs and outreach sync.
6. Dashboard: funnel, follow-up queue, template performance.
7. Stripe Checkout, portal, webhooks, the free/pro gate.
8. Privacy policy, store disclosure update, in-product notice — **before** sync ships to
   the public listing.

Steps 1–4 are the risky ones. Everything after is conventional CRUD.
