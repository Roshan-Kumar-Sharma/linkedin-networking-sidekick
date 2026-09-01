# Development

## Setup

```bash
npm install
npm run build
```

Load `dist/` as an unpacked extension at `chrome://extensions` with **Developer mode** on.

Requires Node 20+. Chrome 120+ is the manifest's declared minimum.

## Day-to-day loop

```bash
npm run watch
```

Rebuilds `dist/` on every source change with inline sourcemaps and React's development
build. After a rebuild:

- **Popup changes** — just reopen the popup.
- **Content script changes** — press reload on `chrome://extensions`, **then reload the
  LinkedIn tab**. Skipping the second step leaves the old script running and is the single
  most common source of "my change did nothing".
- **Service worker changes** — press reload; click "service worker" to open its console.

`npm run watch` copies static assets once at startup. If you edit `static/manifest.json`
or the icons, restart it.

## Project layout

```
src/
  background.ts            service worker — seeds storage, reconciles network
                           snapshots, keeps the toolbar badge in sync
  content/
    job-content.ts         answers GET_JOB_DRAFT on /jobs/*
    message-content.ts     answers PING_CONTEXT and GET_RECIPIENT_NAME
    network-content.ts     observes /mynetwork/* and posts snapshots
  linkedin/
    selectors.ts           every CSS selector lives here
    extractors.ts          DOM -> JobDraft | recipient name
  shared/
    types.ts               data model + SCHEMA_VERSION
    constants.ts           storage keys, limits, starter templates
    storage.ts             the only module that touches chrome.storage
    template.ts            placeholders, aliases, rendering
    messages.ts            popup <-> content script contract
    utils.ts               slugs, hashes, ids, URL cleaning
  popup/
    App.tsx                shell, tabs, mutation handlers
    chrome-bridge.ts       tab messaging, clipboard, download
    components/            one component per tab + Field + Onboarding
                           (ComposeTab, OutreachTab, TemplatesTab, JobsTab, ProfileTab)
    popup.css              all styles, light and dark
static/
  manifest.json            version is injected from package.json at build time
  popup.html
  icons/                   generated — do not hand-edit
scripts/
  build.mjs                esbuild bundle + static copy
  test.mjs                 bundles tests/*.test.ts, runs node --test
  package.mjs              clean build + zip into release/
  generate-icons.mjs       dependency-free PNG generator
tests/
```

## Conventions

- **`storage.ts` owns all persistence.** No other module imports `chrome.storage`.
- **Every mutation returns the new `ExtensionState`.** Callers swap it into React state;
  nothing re-reads after a write.
- **Extractors are pure functions over a `Document`.** They never touch globals, which is
  what makes them testable.
- **Selectors go in `selectors.ts`, ordered most specific first.** `firstVisibleText` walks
  the array and returns the first non-empty match.
- **Errors surface in the status banner.** Mutations in `App.tsx` go through `run()`, which
  catches and displays. Never let a rejection die in the console.

## When LinkedIn breaks the selectors

This will happen. It is the main maintenance cost of the project.

**Symptom:** "Capture this page" or "Detect from page" reports nothing found on a page
where the data is clearly visible.

**Fix:**

1. Open the LinkedIn page and inspect the element you need.
2. Prefer, in order: a `data-testid` attribute, a semantic class
   (`job-details-jobs-unified-top-card__job-title`), a structural selector (`main h1`).
   Avoid generated class names — they change every deploy.
3. Add the new selector to the **top** of the relevant array in `selectors.ts`. Leave the
   old ones below; LinkedIn A/B tests layouts, and users on the old one still need them.
4. Rebuild, reload the extension, reload the LinkedIn tab, retest.

**Test a selector without rebuilding** by pasting it into the LinkedIn tab's console:

```js
document.querySelector("[data-testid='job-details-jobs-unified-top-card-title']")?.innerText
```

**Job extraction has three independent layers**, tried in order, so a broken CSS selector
usually degrades rather than fails:

1. Visible DOM text via `selectors.ts`
2. JSON-LD `JobPosting` structured data in `<script type="application/ld+json">`
3. The `og:title` meta tag or `document.title`, parsed for `Title | Company` or
   `Title at Company`

Structured data is the most stable of the three. If you are adding a new field, look for it
in the JSON-LD first.

**Recipient extraction** tries named selectors, then falls back to walking `/in/` profile
anchors and reading their inner text. `looksLikeRecipientName()` filters out the obvious
false positives — `Active now`, `Messaging`, `1st degree connection`, anything over 80
characters or containing an `@`.

## Adding a placeholder

1. Add the field to `UserProfile` in `types.ts`.
2. Add it to `createEmptyProfile()` in `constants.ts`.
3. Add it to `normalizeProfile()` in `storage.ts`.
4. Map it in `buildTemplateVariables()` in `template.ts`.
5. Document it in `PLACEHOLDER_DOCS` — this drives the in-popup reference table.
6. Add an input to `TEXT_FIELDS` in `ProfileTab.tsx`.
7. Add aliases to `ALIASES` if there is an obvious alternative spelling.
8. Update [templates.md](templates.md).

No migration is needed for a new optional profile field: `normalizeProfile()` defaults
anything missing to an empty string.

## Adding a permission

Don't, unless you have exhausted the alternatives. Every permission adds an install-time
warning and a question at store review. Current set:

| Permission | Why |
|---|---|
| `storage` | The state key. |
| `scripting` | Re-injecting content scripts into tabs that predate installation. |
| `activeTab` | Grants access to the current tab when the user clicks the toolbar icon. |

`chrome.tabs.create()` is used to open the connections page and needs **no** permission —
only reading a tab's properties does, which is why `tabs` is still absent.
| `host_permissions: https://www.linkedin.com/*` | Declared content scripts. |

`tabs` was deliberately removed — it triggers a "read your browsing history" warning, and
`activeTab` plus the host permission covers every call the popup makes.

## Icons

```bash
npm run icons
```

`scripts/generate-icons.mjs` rasterises the mark analytically and writes PNGs by hand
(deflate from `node:zlib`, CRC32 and chunk framing inline). No image dependency, no binary
blob to trust. Edit the geometry in `sample()`, regenerate, and commit the PNGs.

Shapes are defined in 0–1 space so they scale to any size. Detail is gated on size: the
three dots inside the bubble are drawn only at 32px and above, because at 16px they turn to
mush.

## Releasing

```bash
npm run verify     # typecheck + test + build
npm run package    # release/referral-sidekick-<version>.zip
```

Then follow [publishing.md](publishing.md).
