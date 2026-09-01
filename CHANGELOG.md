# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versioning follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.2.0] — 2026-09-02

Acceptance detection — roadmap phase 2.2. The log from 1.1.0 knew who you had invited but
not who had said yes, so you still had to reconcile it against LinkedIn by hand.

### Added
- **Acceptance detection.** Open your own connections page from the Outreach tab and anyone
  you had recorded as *invited* who now appears there moves to *Accepted*, tagged so you can
  tell it apart from a stage you set yourself.
- **Toolbar badge** counting people who accepted and have not been messaged. It needs no
  clearing — messaging someone moves them past *accepted*, so the count falls on its own.
- **Sync panel** in the Outreach tab: buttons that open your connections or sent
  invitations, the result of the last check, when it last ran, and a toggle to switch the
  whole thing off.
- `network-content.js`, a content script on `/mynetwork/*` that observes the rendered list
  and reports it. A MutationObserver picks up rows as you scroll, sends only people not
  already reported for that page view, and stops after five minutes.
- 12 tests covering reconciliation, the toggle, idempotency, and the upgrade.

### Changed
- **Storage schema v4.** Additive: `settings`, `networkSync`, and two fields per outreach
  record. A 1.1.x install upgrades on the next popup open with the log intact.
- The service worker now also reconciles snapshots and maintains the badge; the popup is
  usually closed when a snapshot arrives, so it cannot own this.
- Privacy policy, compliance notes, and the host-permission justification updated to
  describe reading the user's own network pages.

### Design note — absence proves nothing

The original 2.2 design inferred that an invitation was withdrawn when the person
disappeared from the sent-invitations list. That was dropped during implementation: both
network pages paginate, so scraping 20 rows of 200 pending invitations would mark the other
180 withdrawn. Reconciliation now draws conclusions **only** from a person being present in
a snapshot. Someone missing from a page means nothing was learned about them.

Two related limits, both deliberate: a record with no profile URL is never auto-advanced
(name matching is good enough to warn a human, not to silently rewrite a stage), and a
snapshot can never add someone to the log — only move someone already in it.

### Compliance

No new permissions. `chrome.tabs.create()` needs none, so `tabs` is still absent and the
extension still shows no "read your browsing history" warning. The only page load it ever
causes is a visible foreground tab opened because the user pressed a button. There is no
alarm, no background refresh, and no request to LinkedIn — the observe-never-act rule in
docs/compliance.md is intact.

## [1.1.0] — 2026-09-01

The outreach log — roadmap phase 2.1. Version 1.0 wrote you a good message and then forgot
it ever happened. Send thirty connection requests on Monday and by Thursday you cannot
remember which accepted, which you already messaged, or which are still waiting. This
release makes the extension remember.

### Added
- **Outreach log.** Copying a message records who it was for: their name, profile URL,
  the company and role, and the date. Nothing extra is read from their profile.
- **Outreach tab**, grouping people by stage — invited, accepted, messaged, replied,
  closed — with per-person notes, a profile link, search, and delete.
- **Stages set by hand.** A connection-note template files someone under *invited*; any
  other template files them under *messaged*. Everything past that is yours to mark,
  because nothing detects acceptances or replies.
- **"Ready to message" banner** counting people who accepted but have not been messaged.
- **Duplicate warning in Compose** — "You already contacted Priya Raman 3 days ago" —
  before you write to someone twice.
- **Stale marker** on anyone sitting in *messaged* for a week or more.
- **Recipient profile URL extraction**, canonicalised so the same person reached from a
  conversation, a search result, and their own page collapses to one record.
- 17 more tests, covering identity, stage transitions, and URL canonicalisation.

### Changed
- **Storage schema v3.** Purely additive — `outreach` defaults to `[]`, and a 1.0.x install
  upgrades on the next popup open with profile, templates, and jobs untouched.
- The copy path now reports clipboard success independently of logging, so a storage
  failure can never be misread as a failed copy.
- Privacy policy updated to describe exactly what the log stores about third parties, and
  the store listing's single-purpose statement now covers it.

### Fixed
- **A person could be logged under someone else's identity.** Detecting a recipient captured
  their profile URL; typing a different name over it kept that URL, so the next person
  copied silently overwrote the first person's record. A detected URL is now discarded as
  soon as the name it was detected alongside changes. Found while testing the UI, and
  covered by a regression test.

## [1.0.0] — 2026-08-23

First release intended for the Chrome Web Store. Version 0.1.x was a personal tool with
the author's own details hard-coded into it; this release makes it usable by anyone.

### Added
- **User profile** — name, headline, experience, skills, contact details, and links, plus
  unlimited user-defined custom fields. Every field is available to templates as a
  placeholder.
- **Unlimited templates** — create, rename, categorise, duplicate, and delete. Replaces the
  fixed employee/HR pair.
- **First-run onboarding** so a new install produces a working message immediately.
- **Placeholder warnings** — the Compose tab distinguishes placeholders whose profile field
  is blank from placeholders that match nothing at all.
- **Connection-note character counter** against LinkedIn's 300-character limit.
- **`{{recipientFirstName}}`**, derived from the detected name.
- **Recipient detection on member profile pages** (`/in/…`), not just conversations.
- **JSON export and import** of profile and templates.
- **Dark mode.**
- **Icon set** (16/32/48/128), generated by a dependency-free script.
- **Test suite** — 18 tests across storage, migration, and template rendering.
- `npm run watch`, `npm run test`, `npm run verify`, `npm run package`, `npm run icons`.
- Full documentation in [`docs/`](docs/README.md).

### Changed
- **Storage schema v2**, under the new key `referralSidekickState`. Templates are now an
  array rather than a fixed map.
- **Renamed** to *Referral Sidekick for LinkedIn*. Leading with another company's trademark
  is a common store-review rejection.
- **Production builds set `NODE_ENV` and minify** — `popup.js` dropped from 1.19 MB to
  226 KB.
- **Popup rebuilt** as four tabs (Compose, Templates, Jobs, Profile) in place of one long
  scrolling column.
- The manifest version is now injected from `package.json` at build time, so the two cannot
  drift.
- Saved job cap raised from 20 to 50.

### Removed
- **All personal data from the shipped defaults** — the previous starter templates embedded
  a specific resume link, phone number, and LinkedIn profile. A test now asserts they stay
  out.
- The `tabs` permission, which triggered a "read your browsing history" install warning.
  `activeTab` plus the LinkedIn host permission covers everything the popup needs.
- The unused `FILL_MESSAGE` message type.

### Migration
Existing 0.1.x installs upgrade automatically on first run. Both templates and every saved
job carry across **verbatim** — template bodies are not rewritten, and all 0.1.x
placeholder spellings (`{{name}}`, `{{company_name}}`, `{{job_position}}`, `{{job_link}}`)
keep working as aliases. The old storage key is removed once migrated.

## [0.1.0] — 2026-04-02

Initial personal build: job capture from LinkedIn job pages, recipient detection from
conversations, two hard-coded message templates, copy to clipboard.
