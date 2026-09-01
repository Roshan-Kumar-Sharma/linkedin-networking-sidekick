# Architecture

## Design constraints

Three rules shaped every decision here:

1. **No auto-send.** The extension never clicks LinkedIn's send button, never submits a
   connection request, and never types into LinkedIn's composer. It produces text and puts
   it on the clipboard. This is what separates it from the LinkedIn automation tools that
   get accounts restricted — see [compliance.md](compliance.md).
2. **No network.** There is no backend, no analytics, no telemetry, no remote config. The
   extension makes zero outbound requests. This makes the Chrome Web Store data
   disclosures trivially honest and the privacy policy short.
3. **Degrade, never block.** LinkedIn's DOM changes without warning. Every scrape has a
   manual fallback: if extraction fails, the user types the field in. A broken selector
   costs convenience, not function.

## The four processes

```
┌─────────────────────────────────────────────────────────────────┐
│  Popup  (React 19, src/popup/)                                  │
│  Compose · Outreach · Templates · Jobs · Profile                │
│  Owns all UI state. Reads and writes storage directly.          │
└────────────┬──────────────────────────────┬─────────────────────┘
             │ chrome.storage.local         │ chrome.tabs.sendMessage
             │                              │
             ▼                              ▼
┌────────────────────────┐   ┌──────────────────────────────────────┐
│  chrome.storage.local  │   │  Content scripts (src/content/)      │
│  one key:              │   │                                      │
│  referralSidekickState │   │  job-content.js                      │
│                        │   │    on /jobs/*                        │
│  profile               │   │    answers GET_JOB_DRAFT             │
│  templates[]           │   │                                      │
│  jobs[]                │   │  message-content.js                  │
│  activeJobId           │   │    on all of linkedin.com            │
│  activeTemplateId      │   │    answers PING_CONTEXT              │
│  onboardingCompletedAt │   │            GET_RECIPIENT_NAME        │
└────────────▲───────────┘   └──────────────────┬───────────────────┘
             │                                  │ reads the DOM
             │                                  ▼
┌────────────┴───────────┐          ┌────────────────────────┐
│  Service worker        │          │  The LinkedIn page     │
│  src/background.ts     │          │  (read-only, always)   │
│  Seeds storage on      │          └────────────────────────┘
│  install and startup.  │
└────────────────────────┘
```

The service worker seeds storage on `onInstalled` and `onStartup` so a first-run popup never
opens against empty storage. Since 1.2.0 it also owns two things the popup cannot: it
receives `NETWORK_SNAPSHOT` messages from the network observer and reconciles them (the
popup is usually closed when those arrive), and it keeps the toolbar badge in sync by
listening to `chrome.storage.onChanged`. It still holds no state of its own, and the popup
still talks to content scripts directly.

## Request flow: detecting an acceptance

```
User clicks "Open my connections"
        │
        ▼
chrome.tabs.create({ active: true })   ← visible, foreground, user-initiated
        │
        ▼
LinkedIn renders the connections page; the user scrolls it
        │
        ▼
network-content.js  ── MutationObserver, 900ms debounce ──►
        │  extractNetworkPeople(document, pathname)
        │  reports only people not already sent this page view
        ▼
Service worker ──► reconcileNetworkSnapshot(snapshot)
        │            present + stage "invited"  ->  "accepted"
        │            absent                     ->  nothing
        ▼
chrome.storage.onChanged ──► refreshBadge()
        │
        ▼
Badge shows how many people are ready to be messaged
```

The badge needs no clearing logic: it counts records at stage `accepted`, and messaging
someone moves them to `messaged`, so the number falls on its own.

## Request flow: composing a message

```
User clicks the toolbar icon
        │
        ▼
Popup mounts ──► ensureInitialized()      ──► normalised ExtensionState
        │
        └──────► sendTabMessage(PING_CONTEXT)
                        │
                        ▼
                message-content.js reads the active tab's DOM
                        │
                        ▼
                { page, hasComposer, recipientName, jobDraft }
                        │
                        ▼
        Popup pre-fills the recipient name and job draft

User picks a template
        │
        ▼
buildTemplateVariables({ profile, job, recipientName })
        │
        ▼
renderTemplate(body, variables)  ──► preview textarea
inspectTemplate(body, variables) ──► blank / unknown placeholder warnings
        │
        ▼
User clicks Copy ──► navigator.clipboard.writeText()
        │
        ├──► logOutreach({ person, profileUrl, job, templateCategory })
        │       records or updates one OutreachRecord
        │
        ▼
User pastes into LinkedIn and presses send themselves
```

The clipboard write is awaited and reported **before** the log is written. A storage failure
must never render as "could not copy" — the user needs to know the text is on their
clipboard regardless.

## Module map

| Path | Responsibility |
|---|---|
| `src/background.ts` | Service worker. Seeds storage, nothing else. |
| `src/content/job-content.ts` | Answers `GET_JOB_DRAFT` on job pages. |
| `src/content/message-content.ts` | Answers `PING_CONTEXT` and `GET_RECIPIENT_NAME` anywhere on LinkedIn. |
| `src/content/network-content.ts` | Observes `/mynetwork/*` while the user is on it and posts snapshots to the service worker. Pure observer — never navigates, fetches, or clicks. |
| `src/linkedin/selectors.ts` | Every CSS selector, in one file, ordered most-specific first. **This is the file that breaks when LinkedIn ships a redesign.** |
| `src/linkedin/extractors.ts` | Turns the DOM into a `JobDraft` or a recipient name. Pure functions over a `Document`, so they are testable without a browser. |
| `src/shared/types.ts` | The whole data model, plus `SCHEMA_VERSION`. |
| `src/shared/constants.ts` | Storage keys, limits, starter templates. |
| `src/shared/storage.ts` | The only module that touches `chrome.storage`. Normalisation, migration, and every mutation. |
| `src/shared/template.ts` | Placeholder resolution, aliases, rendering, issue detection. |
| `src/shared/messages.ts` | The popup ↔ content script contract. |
| `src/shared/utils.ts` | Slugs, hashes, IDs, URL cleaning. |
| `src/popup/App.tsx` | Shell: tabs, status banner, onboarding gate, and every mutation handler. |
| `src/popup/chrome-bridge.ts` | Tab messaging, content-script re-injection, clipboard, file download. |
| `src/popup/components/` | One component per tab, plus `Field` and `Onboarding`. |
| `src/popup/components/OutreachTab.tsx` | The outreach log, grouped by stage. Row-level state (expanded, unsaved note) is local to the row. |

## Key decisions and why

**A single storage key rather than many.** Every read goes through `ensureInitialized()`,
which normalises and repairs the whole object in one pass. There is no way to read a
half-migrated state, and no multi-key write that can tear.

**All mutations return the new state.** Every function in `storage.ts` writes and then
returns the resulting `ExtensionState`. The popup's `run()` helper swaps that into React
state. There is no cache to invalidate and no re-read after write.

**Extractors take a `Document` parameter** instead of reaching for the global. That is what
makes them unit-testable against a fixture, and it costs nothing.

**Content scripts are re-injectable.** A LinkedIn tab that was already open when the
extension was installed or reloaded has no content script. `sendTabMessage` catches the
resulting error, injects the scripts via `chrome.scripting`, and retries once. Without
this, the extension appears broken until the user reloads the tab.

**Unknown placeholders render verbatim.** `{{jobTtile}}` stays as `{{jobTtile}}` in the
preview instead of becoming an empty string. A typo you can see is a typo you fix before
sending it to a hiring manager.

**Two content scripts, not one.** `job-content.js` is scoped to `/jobs/*` so the job
extractor — the heavier of the two — is not parsed on every LinkedIn page.

## What is deliberately absent

- **A backend.** Version 1.0 has no account, no sync, and no server. See
  [web-platform.md](web-platform.md) for how that changes, and what it costs in disclosure.
- **The `tabs` permission.** It triggers a "read your browsing history" install warning.
  `activeTab` plus the LinkedIn host permission covers everything the popup needs.
- **Any write path into LinkedIn's DOM.** `getMessageComposer()` exists only to detect
  whether a composer is present, so the popup can hint at what page you are on. It is
  never written to.
