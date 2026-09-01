# Compliance

Two rulebooks apply: **LinkedIn's User Agreement** and the **Chrome Web Store Program
Policies**. This document records where the extension sits against both, and where the
roadmap gets dangerous.

## LinkedIn's User Agreement

The relevant prohibitions are on using bots or automated methods to access the service,
copying profiles or data through automated means, and overloading the service.

### Where 1.0 stands

| Behaviour | Prohibited? | Does the extension do it? |
|---|---|---|
| Sending messages or invitations automatically | **Yes** | No. There is no send path. The extension writes to the clipboard. |
| Bulk or scheduled outreach | **Yes** | No. One message at a time, pasted by hand. |
| Scraping profile lists or exporting contacts | **Yes** | No. It reads one job posting or one person's displayed name, only on the page the user is already looking at. |
| Automated navigation or background requests to LinkedIn | **Yes** | No. The extension never navigates, never fetches, and does nothing unless the user clicks. |
| Reading the page the user has open | No | Yes — this is what it does. |
| Keeping a record of people contacted | No | Yes, locally. One row per person the user copied a message for, written only at that moment. Not a harvested list. |

The distinction that matters: **the extension never generates activity on LinkedIn's
servers.** Every request LinkedIn sees comes from the user clicking something themselves.
The extension is a text editor that happens to know what page you are on.

This is a materially different posture from tools like HeyReach, Expandi, Dripify, or
Waalaxy, which drive the LinkedIn UI on the user's behalf and produce request patterns
LinkedIn's detection systems classify as non-human. Those tools get accounts restricted.
This one cannot, because it generates no requests at all.

### Acceptance detection, as shipped in 1.2.0

The feature the roadmap flagged as risky is now built. It took the acceptable row of the
table below, and nothing else:

- The only page load the extension ever causes is `chrome.tabs.create({ active: true })`
  when the user presses a button. Visible, foreground, one page, on demand.
- The content script on `/mynetwork/*` reads what LinkedIn has already rendered. It issues
  no requests, clicks nothing, and scrolls nothing — the user scrolls, the observer notices.
- There is no alarm, no `setInterval` that touches LinkedIn, and no background refresh. The
  observer's only timers are a 900 ms debounce and a 5-minute stop.
- It reads the user's **own** connections and sent invitations. It does not read anyone
  else's network, and does not touch a company's People tab.
- A toggle turns the whole path off, and with it off nothing reported is acted on.

The people it reads are the user's own connections — but only those already in the outreach
log are matched, and nobody new is ever added to it from a snapshot. A snapshot cannot grow
the log; it can only move someone already in it from `invited` to `accepted`.

### Where the roadmap got risky

There is a safe way to do this and an unsafe way:

| Approach | Verdict |
|---|---|
| Read `/mynetwork/…` pages **while the user is already viewing them**, record what is on screen, and diff against last time | **Acceptable.** Same posture as 1.0: passive observation of a page the user opened. |
| Open a LinkedIn tab in the background on a timer to check for acceptances | **Not acceptable.** This is automated access. It generates requests the user did not make, on a schedule — exactly the pattern that gets detected. |
| Call LinkedIn's internal Voyager API directly | **Not acceptable.** Unambiguous automated access, and a fast route to both an account restriction and a store takedown. |

**The rule to hold: the extension may observe, it may never act.** A "Sync now" button that
opens the connections page in a visible tab and reads what loads keeps the user in the
loop and the request count human. A background poller does not. This constraint is
non-negotiable in review — see [roadmap.md](roadmap.md#the-constraint-that-shapes-phase-2).

## Chrome Web Store Program Policies

### Single purpose

Every extension must have one narrow, well-defined purpose, and the listing must describe
that purpose accurately.

Declared purpose:

> Helps the user run their own job referral outreach on LinkedIn: it fills their saved
> message templates with details from the job posting and person they are viewing, and keeps
> a local record of who they have already contacted so they can follow up.

Job capture, recipient detection, template management, the profile, and the outreach log
all serve that one purpose directly — the log exists so the user knows who to follow up
with, which is the second half of the same task. Adding an unrelated feature — a resume
builder, a salary tool, autofill for other job boards — would break single purpose and
require either a separate extension or a re-scoped declaration.

**On the outreach log specifically.** It stores names of *other people*. Nothing is
transmitted, so the store's data-collection disclosures do not change, but two lines must
not be crossed:

- It is written only when the user copies a message, for the one person they were writing
  to. Anything that builds a list of people from a page — a company's People tab, a search
  result, a connections list — is scraping, and LinkedIn prohibits it.
- It stores a name, a profile link, and stages. Pulling in headlines, photos, or employment
  history would be collecting data beyond what the single purpose needs, which the Limited
  Use policy forbids outright.

### Minimum permissions

Required: request only what is needed, and justify each one.

`tabs` was removed for this reason. It triggers a "read your browsing history" install
warning and `activeTab` plus the LinkedIn host permission covers every call the popup
makes. Before adding any permission, re-read
[development.md](development.md#adding-a-permission).

### Limited Use and disclosure (enforced since 1 August 2026)

The 2026 policy update tightened three things:

1. Collected data must be **strictly necessary to the disclosed single purpose**.
2. **All** data collection must be prominently disclosed, whether or not it relates to the
   single purpose.
3. Developers must **proactively notify users of any change to data handling practices**
   after installation.

Version 1.0 satisfies all three trivially: it collects nothing, transmits nothing, and
declares nothing.

**Point 3 is the one to plan around.** Shipping the sync service into an extension that
users installed on a "no data leaves your browser" promise is a data-handling change. It
requires updating the privacy policy *and* an in-product notice, before the feature is
active, with sync opt-in rather than on by default. Doing it quietly risks removal. See
[roadmap.md](roadmap.md#the-disclosure-problem).

### Remotely hosted code

MV3 forbids executing remotely hosted code. The build bundles everything into `dist/` with
esbuild — no CDN, no `eval`, no dynamic `import()` from a URL. When the sync service
arrives it must exchange **data** with the API, never code.

## Trademark and branding

- The name uses the "X for Y" pattern rather than leading with the trademark.
- The icon uses an unrelated blue-violet gradient and a generic speech bubble — no
  LinkedIn logo, no LinkedIn brand blue.
- The listing carries an explicit non-affiliation statement.
- Screenshots minimise LinkedIn UI and never show a real person.

## Standing checks

Before each release:

- [ ] No new permission was added without justification in the listing.
- [ ] No code path sends, submits, clicks, or types into LinkedIn.
- [ ] No code path issues a network request.
- [ ] No background timer touches LinkedIn.
- [ ] The listing describes only what this build does.
- [ ] The privacy policy still matches the code — including everything the outreach log
      stores about third parties.

The last one is the one that will eventually be false. Check it honestly.
