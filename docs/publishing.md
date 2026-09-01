# Publishing to the Chrome Web Store

End-to-end guide for shipping a release. Budget **one to three business days** for review
on a first submission; updates are usually faster but can take a week if flagged.

## One-time setup

1. **Register a developer account** at
   [chrome.google.com/webstore/devconsole](https://chrome.google.com/webstore/devconsole)
   with a Google account you will still control in five years. Not a work account — you
   lose the listing when you lose the account.
2. **Pay the one-time US$5 registration fee.**
3. **Verify your contact email** in the developer dashboard. Unverified accounts cannot
   publish, and this is the address Google uses for takedown and policy notices.
4. **Host the privacy policy.** [privacy-policy.md](privacy-policy.md) is written to be
   published as-is. It needs a stable public URL — a GitHub Pages site, a Notion page, or
   a plain file on any domain you control. The listing form requires the URL, and a dead
   link is grounds for removal.

## Pre-submission checklist

```bash
npm run verify     # typecheck + test + build
npm run package    # -> release/referral-sidekick-<version>.zip
```

- [ ] `npm run verify` passes clean.
- [ ] The [manual QA checklist](testing.md#manual-qa-checklist) has been walked.
- [ ] `package.json` version is bumped (the manifest version is injected from it at build
      time, so they cannot drift).
- [ ] [CHANGELOG.md](../CHANGELOG.md) has an entry for this version.
- [ ] The ZIP contains **only** `dist/` output — no source, no `node_modules`, no `.map`
      files. Verify with `unzip -l release/*.zip`.
- [ ] No personal data in `src/shared/constants.ts`. The test suite asserts this, but look
      anyway.
- [ ] The privacy policy URL loads in a private window.

### Version numbers

Chrome requires 1–4 dot-separated integers, each 0–65535. **The version must strictly
increase on every upload** — you cannot re-upload the same version, even to fix a typo in
a rejected submission. Keep a version in reserve: a rejection means bumping to `1.0.1` and
rebuilding.

## Filling in the listing

Every field's exact text is in [store-listing.md](store-listing.md). Copy from there rather
than improvising — the description is written to match the declared single purpose, and
that alignment is what review checks.

### Assets you must supply

| Asset | Requirement |
|---|---|
| Icon | 128×128 PNG — `dist/icons/icon-128.png` |
| Screenshots | 1–5 at **1280×800** or 640×400. At least one is mandatory. |
| Small promo tile | 440×280 PNG. Optional, but required to be eligible for any store featuring. |

**Screenshots to take** (open the popup, screenshot at 1280×800 with the popup centred):

1. Compose tab with a job captured, a recipient detected, and a rendered preview — this is
   the one that sells it.
2. Templates tab showing several templates and the placeholder reference.
3. Profile tab showing the fields that feed placeholders.
4. The blank-placeholder warning, to demonstrate the safety net.

Do not put a real person's name or photo in a screenshot. Use a plausible fictional name.
Do not show LinkedIn's logo or UI chrome any more than is unavoidable — see
[compliance.md](compliance.md).

## The Privacy practices tab

This is where submissions get rejected. Since **1 August 2026**, the Limited Use policy
requires that any data an extension collects be *strictly necessary to its disclosed single
purpose*, that all collection be prominently disclosed, and that users be proactively
notified of any later change in data handling.

For version 1.0 the answers are simple, because the extension has no backend:

**Single purpose** — one sentence, and it must match the description:

> Helps the user run their own job referral outreach on LinkedIn: it fills their saved
> message templates with details from the job posting and person they are viewing, and keeps
> a local record of who they have already contacted so they can follow up.

**Permission justifications:**

| Permission | Justification to paste |
|---|---|
| `storage` | Saves the user's message templates, profile details, captured job list, and their own record of who they have contacted, on their own device. No data leaves the browser. |
| `activeTab` | Reads the currently open LinkedIn tab, only when the user clicks the extension icon, to detect the job posting or the name of the person they are viewing. |
| `scripting` | Injects the content script into a LinkedIn tab that was already open before the extension was installed or reloaded, so the user does not have to reload the page. |
| `host_permissions` (`https://www.linkedin.com/*`) | The extension only functions on LinkedIn job pages, member profiles, conversations, and the user's own network pages, where it reads the job title, company name, and names shown on screen to fill in templates and to update the user's own record of who they have contacted. |

**Data usage disclosures** — tick **nothing**. The extension collects no data as the store
defines it: nothing is transmitted anywhere. The outreach log stores third-party names, but
only on the user's own device, so it is storage rather than collection. Then affirm all
three certifications (no unrelated use, no unrelated transfer, no sale).

> **If you ever add the sync service** described in [web-platform.md](web-platform.md),
> every answer here changes. You must declare "Personally identifiable information" and
> "User activity", update the privacy policy, *and* proactively notify existing users of
> the change in data handling. Shipping sync silently into an extension disclosed as
> local-only is the fastest route to removal.

## Distribution

- **Visibility: Public** to be listed and searchable. **Unlisted** works for a private beta
  — the link works but the store does not index it. Ship unlisted first if you want real
  users before public reviews start accumulating.
- **Regions:** all, unless you have a reason.
- **Category:** Workflow & Planning.
- **Language:** English (add others only if the UI is genuinely translated).

## Submit

Upload the ZIP, complete every tab, then **Submit for review**.

While in review you cannot edit the submission. To change anything you must cancel, fix,
bump the version, and resubmit.

## If it is rejected

Google's rejection email names a specific policy. The three that hit this category of
extension:

**"Single purpose" violation.** The description promises more than the declared purpose, or
the feature set spans unrelated jobs. Fix: narrow the description to exactly what the
extension does. Do not describe the roadmap in the listing.

**"Request minimum permissions."** A permission is declared but not obviously exercised.
Fix: remove it. This is why `tabs` is not in the manifest.

**Trademark / brand.** Extension names that lead with another company's trademark read as
official products. "Referral Sidekick for LinkedIn" uses the accepted "X for Y" pattern —
keep it that way, keep LinkedIn's logo and brand colours out of the icon and promo tiles,
and state plainly in the description that the extension is not affiliated with LinkedIn.

Reply to the rejection with a concrete explanation of what changed. Do not resubmit
unchanged and hope for a different reviewer.

## After publishing

- The listing goes live within a few hours of approval.
- Users auto-update within ~24 hours of a new version being approved.
- Watch the **Support** tab for reviews. Selector breakage shows up there first, usually as
  "stopped working".
- Keep the privacy policy URL alive. A 404 gets extensions pulled.

## Other browsers

**Microsoft Edge Add-ons** — accepts the same MV3 ZIP with no code changes. Free to
register. A second store listing for one upload is worth the twenty minutes.

**Firefox (AMO)** — needs `browser_specific_settings` in the manifest and Firefox
implements MV3 service workers differently. Real work, not a repackage. Only worth it if
requests come in.
