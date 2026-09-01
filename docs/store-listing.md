# Chrome Web Store listing copy

Paste these verbatim. The wording is aligned with the declared single purpose — that
alignment is what review checks.

---

## Name (45 characters max)

```
Referral Sidekick for LinkedIn
```

30 characters. Leads with the product, not the trademark, which is the pattern that
survives review.

## Short description (132 characters max)

```
Fill your own message templates with the job and person you're viewing on LinkedIn. Copy, paste, send it yourself.
```

113 characters. "Send it yourself" is doing real work here: it tells a reviewer, in the
first thing they read, that this is not an automation tool.

## Category

Workflow & Planning

## Language

English

---

## Detailed description

```
Asking for a referral works. Retyping the same message forty times does not.

Referral Sidekick remembers the job you applied to, remembers how you like to word
things, and hands you a finished message with the right name, company, and role already
filled in. You read it, you paste it, you press send.

It never sends anything for you. There is no automation, no bulk messaging, and no
send button anywhere in the extension.


HOW IT WORKS

1. Open a LinkedIn job post and click "Capture this page". The company, title, and link
   are saved.
2. Open a conversation or a member's profile. The extension picks up their name.
3. Pick one of your templates. The preview shows the finished message.
4. Click Copy, paste it into LinkedIn, and send it yourself.


WRITE YOUR OWN TEMPLATES

Create as many as you want and label them however you like — referral requests,
recruiter follow-ups, connection request notes, second nudges.

Drop placeholders anywhere in the text and they fill themselves in:

  {{recipientFirstName}}  the person you're messaging
  {{companyName}}         from the job you saved
  {{jobTitle}}            from the job you saved
  {{jobLink}}             from the job you saved
  {{myName}}              from your profile
  {{myResume}}            from your profile
  {{mySkills}}            from your profile

Plus your own custom fields — notice period, visa status, calendar link, anything you
find yourself typing twice.


KEEPS TRACK OF WHO YOU CONTACTED

Every message you copy is logged against the person you copied it for. Move them along
as things happen:

  Invited -> Accepted -> Messaged -> Replied -> Closed

So you can answer the question that actually matters on a Thursday: who accepted my
request and still hasn't been messaged? It also warns you before you contact the same
person twice.

Open your own connections page from the extension and anyone you invited who now appears
there is moved to Accepted automatically, with a count on the toolbar icon showing how
many people are waiting to be messaged.

It only reads that page while you are looking at it. Nothing is checked in the
background, nothing is sent, and the log never leaves your computer. You can turn the
whole thing off with one checkbox.


CATCHES MISTAKES BEFORE YOU PASTE

  - Warns when a template references a profile field you haven't filled in yet
  - Flags misspelled placeholders instead of silently leaving a blank in your message
  - Counts characters against LinkedIn's 300-character connection note limit
  - Shows you the exact final text before anything reaches your clipboard


YOUR DATA STAYS ON YOUR COMPUTER

  - No account, no sign-up, no server
  - Makes zero network requests — nothing is uploaded anywhere, ever
  - No analytics, no tracking, no third parties
  - Export your templates and profile to a JSON file whenever you want
  - Delete any outreach entry, or clear the whole log, whenever you want
  - Uninstalling deletes everything


WHAT IT DOES NOT DO

  - Does not send messages or connection requests
  - Does not act on your behalf or run in the background
  - Does not scrape lists of people or export contacts
  - Does not read any website other than LinkedIn

You stay in control of every message that leaves your account.


Referral Sidekick is an independent tool. It is not affiliated with, endorsed by, or
sponsored by LinkedIn Corporation.
```

---

## Privacy practices tab

### Single purpose

```
Helps the user run their own job referral outreach on LinkedIn: it fills their saved
message templates with details from the job posting and person they are viewing, and keeps
a local record of who they have already contacted so they can follow up.
```

### Permission justifications

**storage**
```
Saves the user's message templates, profile details, captured job list, and their own
record of who they have contacted, on their own device. No data leaves the browser.
```

**activeTab**
```
Reads the currently open LinkedIn tab, only when the user clicks the extension icon, to
detect the job posting or the name of the person they are viewing.
```

**scripting**
```
Injects the content script into a LinkedIn tab that was already open before the extension
was installed or reloaded, so the user does not have to reload the page manually.
```

**Host permission — https://www.linkedin.com/***
```
The extension only functions on LinkedIn job pages, member profiles, conversations, and
the user's own network pages. It reads the job title, company name, and names displayed
on screen to fill in the user's message template and to update their own record of who
they have contacted. It never sends messages or requests pages on the user's behalf.
```

### Data usage

Tick **nothing**. Version 1.0 transmits no data.

Then affirm all three certifications:

- [x] I do not sell or transfer user data to third parties, outside of approved use cases
- [x] I do not use or transfer user data for purposes unrelated to my item's single purpose
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes

### Privacy policy URL

The public URL where you published [privacy-policy.md](privacy-policy.md).

---

## Screenshots (1280×800)

| # | Shows | Caption |
|---|---|---|
| 1 | Compose tab: job captured, recipient detected, preview rendered | Your template, filled in and ready to paste |
| 2 | Templates tab: several templates + placeholder reference | Write as many templates as you need |
| 3 | Profile tab | Enter your details once, reuse them everywhere |
| 4 | Outreach tab grouped by stage, with the sync panel | Know who accepted and who is still waiting |
| 5 | Blank-placeholder warning visible | Catches gaps before you send |

Use a fictional recipient name. Never screenshot a real person's profile.

---

## Support

- **Support email:** the address you verified on the developer account.
- **Website:** optional; the privacy policy URL is acceptable.

---

## Pre-submit checks

- [ ] Name is under 45 characters and does not begin with "LinkedIn"
- [ ] Short description is under 132 characters
- [ ] The detailed description does not promise anything the build does not do
- [ ] The roadmap is **not** described in the listing — describing unshipped features is a
      single-purpose rejection waiting to happen
- [ ] The non-affiliation line is present
- [ ] The privacy policy URL loads in a private window
- [ ] Screenshots contain no real person's name or photo
