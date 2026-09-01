# Data model

Everything is stored under a single `chrome.storage.local` key: **`referralSidekickState`**.

## Shape

```ts
interface ExtensionState {
  schemaVersion: number;              // currently 4
  profile: UserProfile;
  jobs: JobContext[];                 // newest first, capped at 50
  activeJobId: string | null;
  templates: MessageTemplate[];       // at least 1, capped at 50
  activeTemplateId: string | null;
  outreach: OutreachRecord[];         // newest first, capped at 500
  settings: Settings;
  networkSync: NetworkSyncState;
  onboardingCompletedAt: string | null;
}
```

### `UserProfile`

Filled in by the user during onboarding or on the Profile tab. **Nothing here is scraped
from LinkedIn.**

```ts
interface UserProfile {
  fullName: string;           // {{myName}}
  headline: string;           // {{myHeadline}}
  yearsOfExperience: string;  // {{myYearsOfExperience}}
  primarySkills: string;      // {{mySkills}}
  email: string;              // {{myEmail}}
  phone: string;              // {{myPhone}}
  linkedInUrl: string;        // {{myLinkedIn}}
  resumeUrl: string;          // {{myResume}}
  portfolioUrl: string;       // {{myPortfolio}}
  githubUrl: string;          // {{myGithub}}
  introVideoUrl: string;      // {{myIntroVideo}}
  customFields: CustomField[];
}

interface CustomField {
  id: string;
  key: string;    // becomes {{key}} — stripped to [A-Za-z0-9_] on save
  value: string;
}
```

`yearsOfExperience` is a **string**, not a number, on purpose: people write `4+`, `~3`, and
`5 years` and all of them read fine in a sentence.

### `MessageTemplate`

```ts
interface MessageTemplate {
  id: string;                 // "tpl_<uuid>", or "starter-*" for shipped ones
  label: string;
  category: "referral" | "hr" | "connection-note" | "follow-up" | "custom";
  body: string;
  createdAt: string;          // ISO 8601
  updatedAt: string;
}
```

`category` is not just a label. `connection-note` switches on the 300-character counter and
the over-limit warning, because LinkedIn truncates invitation notes at that length.

### `JobContext`

```ts
interface JobContext {
  id: string;                 // job_<company-slug>_<title-slug>_<link-hash>
  companyName: string;
  jobTitle: string;
  jobLink: string;            // query string and fragment stripped
  capturedAt: string;
}
```

The ID is derived from the content rather than random, so saving the same posting twice
updates one entry instead of creating a duplicate. `cleanLinkedInUrl` strips `?refId=…` and
similar tracking parameters first, which is what makes the dedupe reliable — the same job
reached from two different search results produces the same ID.

### `OutreachRecord`

One person you contacted about one job. Written automatically when a message is copied.

```ts
type OutreachStage = "invited" | "accepted" | "messaged" | "replied" | "closed";

interface OutreachRecord {
  id: string;
  personName: string;
  profileUrl: string;         // canonical, or "" when it could not be read
  companyName: string;
  jobId: string | null;
  jobTitle: string;
  templateId: string | null;
  stage: OutreachStage;
  invitedAt: string | null;
  messagedAt: string | null;
  acceptedAt: string | null;  // set by hand
  repliedAt: string | null;   // set by hand
  lastTouchedAt: string;
  touchCount: number;
  invitePendingSeenAt: string | null;   // last seen in sent invitations
  acceptedAutomatically: boolean;       // stage advanced by a snapshot, not by hand
  notes: string;
}
```

`OUTREACH_STAGES` in `types.ts` is ordered, and that order **is** the funnel. `stageRank()`
indexes into it, so reordering the array changes which transitions count as forward.

#### Identity and deduplication

Copying a second message for the same person must update their record, not add another. The
identity key is computed by `outreachIdentity()`:

1. **A canonical profile URL when one is available** — `url:https://www.linkedin.com/in/slug`.
   `canonicalProfileUrl()` lowercases the slug and strips the origin, query, and fragment,
   so the same person reached from their own page, a search result, and a conversation all
   collapse to one identity.
2. **Otherwise name plus company** — `name:priya raman|acme corp`. Weaker, but it keeps the
   same person from appearing twice per company, and scoping to the company means two
   different people who share a name at different employers stay separate.

> **The trap this design walks around:** the popup only treats a detected profile URL as
> valid while the recipient name still matches the name it was detected alongside. Type
> over the name and the URL is discarded. Without that, the next person copied inherits the
> previous person's profile URL and silently overwrites their record. There is a regression
> test for exactly this.

### `Settings` and `NetworkSyncState`

```ts
interface Settings {
  detectAcceptances: boolean;   // default true
}

interface NetworkSyncState {
  lastConnectionsSyncAt: string | null;
  lastInvitationsSyncAt: string | null;
  lastResult: NetworkSyncResult | null;   // shown once in the UI, dismissable
}
```

`detectAcceptances` gates the whole reconciliation path. With it off,
`reconcileNetworkSnapshot()` returns the state untouched and records no result — the
content script still runs, but nothing it reports is acted on.

#### Stage transitions

Logging a copy sets a target stage from the template's category — `connection-note` means
`invited`, everything else means `messaged` — and then **only ever moves forward**:

```
stage = max(currentStage, targetStage)
```

Consequences worth knowing:

- Copying a follow-up for someone already marked `replied` does not knock them back to
  `messaged`.
- Automatic logging never advances past `messaged`. `accepted`, `replied`, and `closed` are
  the user's to set, because nothing detects them.
- Stage timestamps are stamped once. Moving to `accepted`, away, and back keeps the
  original `acceptedAt`.

## Invariants

`normalizeState()` runs on every single read and guarantees:

- `jobs` contains only entries with all five fields non-empty.
- `templates` is never empty — if normalisation empties it, the starters are restored.
- Template IDs are unique; later duplicates are dropped.
- `activeJobId` and `activeTemplateId` either point at a live entry or are `null`.
- `customFields` keys are stripped to `[A-Za-z0-9_]` and empty keys are dropped, so a key
  can always be referenced as `{{key}}`.
- `outreach` entries always have a non-empty `personName`; anything else is dropped. IDs
  are unique, `profileUrl` is re-canonicalised on read, `touchCount` is at least 1, and the
  list is sorted newest-touched first.
- `schemaVersion` is set to the current constant.

If the normalised object differs from what was stored, the repaired version is written back
immediately. Corrupt state self-heals on the next popup open rather than throwing.

## Migrations

### v1 → v2 (0.1.x → 1.0.0)

Version 0.1.x stored under **`linkedinMessageHelperState`** with a fixed two-slot template
map:

```ts
{ jobs, activeJobId, templates: { employee: {...}, hr: {...} } }
```

On first run of 1.0.0, `ensureInitialized()` finds no v2 key, reads the legacy key, and:

| v1 | v2 |
|---|---|
| `templates.employee` | `templates[0]`, id `tpl_migrated_employee`, category `referral` |
| `templates.hr` | `templates[1]`, id `tpl_migrated_hr`, category `hr` |
| `jobs`, `activeJobId` | carried across unchanged |
| — | `profile` starts empty; onboarding runs |

**Template bodies are copied verbatim.** A 0.1.x user had their name, phone number, and
resume link typed directly into the template text. The migration does not try to parse
those out into profile fields — guessing wrong would mangle someone's carefully worded
message. The old text keeps working because every v1 placeholder (`{{name}}`,
`{{job_position}}`, `{{company_name}}`, `{{job_link}}`) is registered as an alias in
`template.ts`. The user can move details into the profile at their own pace.

The legacy key is removed once the migration is written, so it runs exactly once.
`tests/storage.test.ts` covers the migration, its idempotency, and the verbatim-body
guarantee.

### v2 → v3 (1.0.0 → 1.1.0)

Purely additive: `outreach` is a new array, and `normalizeState()` defaults a missing or
malformed value to `[]`. No migration function is needed — a v2 blob is read, repaired, and
written back as v3 on the next popup open, with profile, templates, jobs, and onboarding
state untouched.

`SCHEMA_VERSION` was still bumped. It is the number the sync protocol in
[web-platform.md](web-platform.md) will negotiate on, so it needs to track the shape even
when normalisation absorbs the change.

### v3 → v4 (1.1.0 → 1.2.0)

Additive again. `settings` defaults to `{ detectAcceptances: true }`, `networkSync` to all
nulls, and each `OutreachRecord` gains `invitePendingSeenAt: null` and
`acceptedAutomatically: false`. Normalisation supplies all five, so a 1.1.x install upgrades
on the next popup open with the log intact.

Note the deliberate default: `detectAcceptances` is normalised as
`raw?.settings?.detectAcceptances !== false`, so a missing value means **on**, and only an
explicit `false` turns it off. A `!== false` test rather than a truthiness test is what
keeps an upgrading install from silently landing with the feature disabled.

### Writing the next migration

1. Bump `SCHEMA_VERSION` in `src/shared/types.ts`.
2. Add a `migrateV2ToV3(state)` function in `storage.ts`.
3. In `ensureInitialized()`, branch on the stored `schemaVersion` before normalising.
4. Add a test that seeds a realistic v2 blob and asserts nothing the user typed is lost.

Never mutate data in `normalizeState()` that a migration should own. Normalisation repairs
malformed values; migrations reshape valid ones. Mixing them makes it impossible to tell a
corrupt install from an old one.

## Backup format

Export produces:

```json
{
  "kind": "referral-sidekick-backup",
  "schemaVersion": 2,
  "exportedAt": "2026-08-23T10:00:00.000Z",
  "profile": { ... },
  "templates": [ ... ]
}
```

Saved jobs are deliberately excluded — they are a transient work queue, not something worth
carrying to a new machine. Import checks the `kind` field and refuses anything else, then
runs the result through `normalizeState()` like any other read.

## Storage budget

`chrome.storage.local` allows ~10 MB. A realistic install — a full profile, 50 templates
at 1 KB each, 50 jobs — lands under 100 KB. The caps in `constants.ts`
(`MAX_RECENT_JOBS`, `MAX_TEMPLATES`) exist to keep the popup responsive, not to stay under
quota.
