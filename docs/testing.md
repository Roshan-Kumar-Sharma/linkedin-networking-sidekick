# Testing

```bash
npm test        # storage + template suites
npm run verify  # typecheck + test + build — run before every release
```

## Automated coverage

`scripts/test.mjs` bundles each `tests/*.test.ts` through esbuild and hands the result to
`node --test`. Bundling rather than Node's type stripping is what lets the source keep
extensionless imports.

`tests/helpers.ts` installs an in-memory `chrome.storage.local` stub on `globalThis` before
the storage module is imported.

### `tests/storage.test.ts`

| Test | Guards against |
|---|---|
| Fresh install seeds starters, no personal data | Shipping someone's resume link in the defaults — asserts no `drive.google.com`, no phone or Gmail pattern anywhere in the seeded state |
| 0.1.x install keeps bodies and jobs verbatim | The migration rewriting a user's carefully worded template |
| Migrating twice is a no-op | Re-running the migration and duplicating templates |
| Template create / update / duplicate / delete | CRUD regressions |
| The last template cannot be deleted | An empty Templates tab with no way back |
| Job save dedupes on company, title, and link | The same posting saved twice from two search results; also asserts `?refId=` is stripped |
| A job without company or title is rejected | Blank entries in the job list |
| Custom field keys stripped to safe characters | A key that can never be referenced as `{{key}}` |
| Backup round-trips | Export/import losing the profile or templates |
| Foreign JSON is refused | Importing an unrelated file and corrupting state |
| Corrupt state is repaired | A malformed storage blob throwing on popup open |

### `tests/template.test.ts`

| Test | Guards against |
|---|---|
| Canonical placeholders substitute | The core feature |
| Recipient first name is derived | `Hi Priya Raman Iyer,` in greetings |
| 0.1.x aliases still resolve | Upgrades silently breaking old templates |
| Custom fields resolve by key | User-defined placeholders |
| Unknown placeholders render verbatim | A typo becoming an invisible empty string |
| Blank vs unknown are reported separately | The Compose tab's two different warnings |
| Rendering with no job selected | A crash before the first job is saved |

### Not covered automatically

**The extractors.** They need a real LinkedIn DOM, and LinkedIn is authenticated, changes
weekly, and cannot be checked into a fixture without capturing someone's page. They are
written as pure functions over a `Document` so they *can* be tested against a saved
fixture later — that is the highest-value test to add next.

**The popup UI.** Rendered and walked manually during development against a stubbed
`chrome` API. Worth automating if the UI grows.

## Manual QA checklist

Run this before every store submission. Extraction is the part automated tests cannot
reach, and it is the part LinkedIn breaks.

### First run

- [ ] Fresh profile (or **Reset everything**) → onboarding appears.
- [ ] **Save and continue** is disabled until a name is entered.
- [ ] **Skip for now** reaches the main UI; the Compose tab warns about blank placeholders.
- [ ] Reopening the popup does not show onboarding again.

### Upgrade from 0.1.x

- [ ] Install 0.1.x, save a job, edit both templates, then load 1.0.0 over it.
- [ ] Both templates appear with their **exact** previous text.
- [ ] The saved job and its active selection survived.
- [ ] Copying an old template still substitutes `{{name}}` and `{{company_name}}`.

### Job capture

- [ ] `/jobs/view/…` → **Capture this page** saves the right company and title.
- [ ] `/jobs/search/…` with a posting selected in the right pane.
- [ ] `/jobs/collections/…`.
- [ ] The saved link has no `?refId=` or tracking parameters.
- [ ] Capturing the same posting twice leaves one entry.
- [ ] On a non-job page, capture fails with a clear message rather than silence.
- [ ] Manual entry on the Jobs tab works with the content script never involved.

### Recipient detection

- [ ] Full messaging view (`/messaging/thread/…`).
- [ ] The floating chat bubble in the bottom-right corner.
- [ ] A member profile page (`/in/…`).
- [ ] A page with no person on it → clear error, no crash.
- [ ] A detected name can be edited by hand and the preview follows.

### Templates

- [ ] Create, rename, recategorise, duplicate, delete.
- [ ] Delete is disabled when only one template remains.
- [ ] Delete requires the second confirming click.
- [ ] **Save changes** is disabled until something actually changes.
- [ ] Switching templates mid-edit loads the newly selected one.
- [ ] A `connection-note` over 300 characters turns the counter red on both tabs.

### Compose

- [ ] Preview matches the clipboard exactly, including line breaks.
- [ ] Blank placeholders are listed; **Fill them in Profile** jumps to the Profile tab.
- [ ] A misspelled placeholder is listed as unknown and survives into the output.
- [ ] Copy works with no job saved (job placeholders render empty).

### Profile and backup

- [ ] Every field saves and survives a browser restart.
- [ ] A custom field named `notice period!` is saved as `noticeperiod`.
- [ ] That field resolves as `{{noticeperiod}}` in a template.
- [ ] **Export JSON** downloads; **Import JSON** restores into a reset profile.
- [ ] Importing an unrelated `.json` shows an error and changes nothing.
- [ ] **Reset everything** needs two clicks and returns to onboarding.

### Environment

- [ ] Dark mode: every tab, no unreadable text.
- [ ] A LinkedIn tab open *before* the extension was installed still responds (this
      exercises the re-injection path in `chrome-bridge.ts`).
- [ ] A non-LinkedIn tab → popup opens, extraction buttons report cleanly.
- [ ] `chrome://extensions` shows no errors on the extension or service worker.
- [ ] The service worker console is clean after opening and using the popup.

### The one that matters most

- [ ] **Nothing is ever sent.** Walk the whole flow with a real conversation open and
      confirm no message is transmitted, no connection request is submitted, and LinkedIn's
      composer is never written to.
