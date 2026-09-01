# Roadmap

## Shipped — 1.0.0

Multi-user extension: user profile, unlimited named templates, job capture, recipient
detection from conversations and profile pages, placeholder warnings, JSON backup,
dark mode.

## Shipped — 1.1.0 (phase 2.1)

The outreach log. Copying a message records who it was for; the Outreach tab groups people
by stage and Compose warns when you are about to contact someone twice.

---

## Phase 2 — the outreach log

The problem 1.0 does not solve: **you lose track of who you contacted.** You send thirty
connection requests on Monday. By Thursday you cannot remember which ones accepted, which
you already messaged, or which are still waiting on a reply. The work of remembering falls
back on you, which is exactly what the extension was supposed to remove.

Three features, in dependency order.

### 2.1 — Log outreach at the moment of copying — **shipped in 1.1.0**

*Shipped as designed, with three things learned in the building:*

- **Identity is harder than it looks.** A detected profile URL is only valid while the
  recipient name still matches what it was detected alongside. Typing over the name has to
  discard the URL, or the next person logged silently overwrites the previous one. See
  [data-model.md](data-model.md#identity-and-deduplication).
- **Stages only move forward.** Copying a follow-up for someone already marked `replied`
  must not knock them back to `messaged`.
- **Logging must never look like a failed copy.** The clipboard write happens first and its
  success is reported independently; a storage failure downgrades the message rather than
  reporting an error the user would misread.

When the user copies a message, record what happened: who, which company, which job, which
template, and when. That single write turns the extension from a text generator into a
record of your search.

```ts
interface OutreachRecord {
  id: string;
  personName: string;
  profileUrl: string | null;   // the natural identity key
  companyName: string;
  jobId: string | null;
  templateId: string;
  stage: "invited" | "accepted" | "messaged" | "replied" | "closed";
  invitedAt: string | null;
  acceptedAt: string | null;
  messagedAt: string | null;
  lastTouchedAt: string;
  notes: string;
}
```

A new **Outreach** tab lists these grouped by stage, with manual stage buttons. No
detection yet — the user moves records along themselves. Even fully manual this is useful,
and it validates the data model before any scraping is written.

`profileUrl` is the identity key. Names collide; profile URLs do not. Captured in
`message-content.ts` alongside the name, and canonicalised so the same person reached from
three different places collapses to one record.

### 2.2 — Detect who accepted

Once the log exists, fill it in automatically.

**Mechanism.** While the user is viewing `/mynetwork/invite-connect/connections/` or
`/mynetwork/invitation-manager/sent/`, a content script reads the visible list and stores
a snapshot of profile URLs. Diffing snapshots gives you acceptances: someone who was in
*sent invitations* and now appears in *connections* accepted. Someone who left sent
invitations without appearing in connections withdrew or expired.

**A "Check for acceptances" button** opens the connections page in a visible tab. The user
sees it happen. The page loads once, because they asked.

**What this must never become:** a background alarm that opens LinkedIn on a timer. That
crosses from observation into automated access and puts the user's account at risk. See
[the constraint](#the-constraint-that-shapes-phase-2) below.

**Known limits, to be honest about in the UI:**
- Only detects acceptances since the first snapshot — no history on install.
- Requires the user to visit the page; nothing happens if they never click.
- LinkedIn paginates connections; a first sync on a large network needs scrolling.
- Cannot distinguish a withdrawn invitation from an expired one.

### 2.3 — The follow-up queue

With stages and timestamps, the useful question answers itself: **who accepted and has not
been messaged yet?**

1.1.0 already answers it in the crudest possible way — a banner counting people in the
`accepted` group, and a stale marker on anything sitting in `messaged` for a week. What is
still missing is everything that makes it actionable:

- **Ready to message** — accepted, never messaged. The highest-value list in the product.
- **Awaiting reply** — messaged N days ago, no reply. Feeds a follow-up template.
- **Cooling off** — no activity in 14 days.

Chrome notifications for "3 people accepted, ready to message" (requires the
`notifications` permission — justify it in the listing).

Reply detection is *not* proposed. It would mean reading conversation contents, which is a
significant expansion of what the extension reads and a much harder disclosure. The user
marks replies manually.

### 2.4 — Application tracking

The saved jobs list becomes an application tracker: status (`saved` → `applied` →
`screening` → `interviewing` → `offer` / `rejected`), applied date, notes, and CSV export.
Local, manual, no scraping.

---

## The constraint that shapes phase 2

Every phase-2 feature is a variation on one question: *how do you know what happened on
LinkedIn without asking LinkedIn?*

The answer that keeps users safe: **observe pages the user opens, never open pages
yourself.** A content script that reads what is on screen generates zero additional
requests. A background poller generates request patterns that LinkedIn's detection
classifies as non-human, and gets accounts restricted.

This is not a technicality to route around. It is the reason this extension can exist while
LinkedIn automation tools get their users banned. [compliance.md](compliance.md) has the
full analysis.

---

## Phase 3 — the paid web platform

Phase 2 produces data worth keeping. Phase 3 makes it durable and multi-device.

**Free forever:** everything local — templates, jobs, outreach log, manual stages, export.
The extension must stay fully useful with no account. This is the honest position and also
the competitive one: [competitive-analysis.md](competitive-analysis.md) shows the market's
free tiers are generous, and a crippled free tier would simply lose.

**Pro (subscription):** cloud sync across devices, a dashboard with funnel analytics
(sent → accepted → messaged → replied → interview), follow-up reminders by email, response
rate by template, and full history.

Architecture in [web-platform.md](web-platform.md), deployment in
[deployment.md](deployment.md).

### Pricing

The comparable tools cluster at **$9–40/month**, with Huntr Pro around $40 and Teal around
$29 — and the market has visibly soured on that ceiling. Free tiers are generous: Simplify
and Teal both offer unlimited free tracking.

Sensible entry: **$5–7/month, or ~$45/year.** Below the pack, priced as a tool rather than
a career platform. The buyer is unemployed and price-sensitive by definition, and undercuts
on price are the clearest wedge against incumbents with better funding and worse focus.

### The disclosure problem

Sync changes the extension from "makes no network requests" to "transmits your data to a
server". Under the Chrome Web Store rules in force since 1 August 2026 that is a
data-handling change requiring proactive user notification.

Sequence it correctly:

1. Update the privacy policy **before** the feature ships.
2. Update the store listing's data disclosures in the same submission that introduces sync.
3. Show an in-product notice to existing users explaining what changed.
4. Keep sync **opt-in**. Default off, forever.

Doing this quietly risks removal from the store.

---

## Deliberately not planned

**Auto-send, auto-connect, bulk messaging.** The entire safety and compliance argument
rests on their absence. This is the product's spine, not a limitation.

**Scraping employee lists from company pages.** LinkedIn prohibits it and it turns a
personal tool into a data-broker product.

**Reply detection by reading conversations.** Large expansion of what is read for a
feature the user can do with one click.

**AI message generation.** Tempting, and everyone else does it. But it would mean sending
job and profile data to a model provider — the extension's entire pitch is that nothing
leaves the browser. If it ever ships, it belongs in the web platform behind an explicit
opt-in, never in the local extension.

**A resume builder.** Breaks single purpose and competes with tools that do it better.
