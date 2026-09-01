# Referral Sidekick for LinkedIn

A Chrome extension that removes the copy-paste drudgery from job referral outreach.

You still do the applying, the connecting, and the sending. The extension remembers the
job you applied to, remembers how you like to word things, and hands you a finished
message with the right name, company, and role already filled in.

**Nothing is ever sent automatically.** The extension has no send button, makes no network
requests, and stores everything on your own machine.

---

## The workflow it was built around

1. Apply to a job on LinkedIn.
2. Open the company's **People** tab and find employees, recruiters, or hiring managers.
3. Send connection requests — with a personalised note.
4. When someone accepts, message them asking for a referral, or nudge the recruiter about
   your application.

Steps 3 and 4 are where the same six sentences get retyped forty times a week. That is the
part this replaces. The Outreach tab handles the other half of the problem: by Thursday you
cannot remember which of Monday's thirty requests accepted, or which of those you already
messaged.

## What it does

| | |
|---|---|
| **Captures jobs** | One click on a LinkedIn job post saves the company, title, and a cleaned-up link. |
| **Detects who you're talking to** | Reads the name from an open conversation or a member profile page. |
| **Fills your templates** | Your own wording, with `{{recipientFirstName}}`, `{{companyName}}`, `{{jobTitle}}` and your own details substituted in. |
| **Warns before you paste** | Flags blank placeholders, misspelled ones, and connection notes over LinkedIn's 300-character limit. |
| **Remembers who you contacted** | Every copied message is logged. Move people through invited → accepted → messaged → replied, and see at a glance who accepted but hasn't been messaged yet. |
| **Notices who accepted** | Open your own connections page and anyone you invited who now appears there moves to Accepted. The toolbar badge counts who's ready to message. Nothing runs in the background. |
| **Stays yours** | Everything lives in `chrome.storage.local`. Export a JSON backup any time. |

## Install from source

```bash
npm install
npm run build
```

Then open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and
select the `dist/` folder.

## Commands

| Command | What it does |
|---|---|
| `npm run build` | Production bundle into `dist/` (minified, ~226 KB). |
| `npm run watch` | Dev build with sourcemaps, rebuilding on change. |
| `npm test` | Runs the storage and template test suites. |
| `npm run typecheck` | `tsc --noEmit` across `src/` and `tests/`. |
| `npm run verify` | Typecheck, test, and build — run this before every release. |
| `npm run package` | Clean production build zipped into `release/` for the Web Store. |
| `npm run icons` | Regenerates the PNG icon set from `scripts/generate-icons.mjs`. |

## Documentation

Everything else lives in [`docs/`](docs/README.md):

- [Architecture](docs/architecture.md) — how the pieces fit together
- [Data model](docs/data-model.md) — storage schema and migrations
- [Templates](docs/templates.md) — placeholder reference and writing advice
- [Development](docs/development.md) — setup, layout, and fixing broken selectors
- [Testing](docs/testing.md) — automated coverage and the manual QA checklist
- [Publishing](docs/publishing.md) — Chrome Web Store submission, start to finish
- [Store listing](docs/store-listing.md) — the exact copy and disclosures to submit
- [Privacy policy](docs/privacy-policy.md) — required by the store; publish this URL
- [Compliance](docs/compliance.md) — LinkedIn ToS and Web Store policy posture
- [Roadmap](docs/roadmap.md) — what ships after 1.0
- [Web platform](docs/web-platform.md) — architecture for the paid sync service
- [Deployment](docs/deployment.md) — deploying that service
- [Competitive analysis](docs/competitive-analysis.md) — who else is in this market

## Status

Version 1.2.0 — feature-complete for the Chrome Web Store. See the
[roadmap](docs/roadmap.md) for what comes next.
