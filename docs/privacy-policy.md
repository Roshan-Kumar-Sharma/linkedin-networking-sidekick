# Privacy Policy — Referral Sidekick for LinkedIn

**Last updated: 2 September 2026**
**Applies to: extension version 1.x**

> Publish this document at a stable public URL and enter that URL in the Chrome Web Store
> listing. Update the date and the version line whenever the practices below change, and
> notify existing users in-product if the change expands what is collected.

## The short version

Referral Sidekick does not collect your data. It has no server, no account, and no
analytics. It makes no network requests of any kind. Everything you type into it stays in
your own browser, on your own computer.

## What is stored, and where

The extension stores the following using Chrome's `storage.local` API, which keeps data on
your device:

- **Your profile details** — whatever you choose to enter: name, headline, years of
  experience, skills, email, phone, and links to your LinkedIn profile, resume, portfolio,
  GitHub, or intro video, plus any custom fields you create.
- **Your message templates** — the text you write, and its name and category.
- **Jobs you capture** — the company name, job title, and job URL of LinkedIn postings you
  explicitly save, and the time you saved them.
- **Your outreach log** — when you copy a message, the extension records who you copied it
  for: their displayed name, their LinkedIn profile URL if it could be read from the page,
  the company and role you were writing about, which stage you have marked them at, the
  dates of those stages, and any note you add yourself.

That is the complete list.

### About the outreach log

The outreach log contains the names of other people — the ones you contact. It is worth
being explicit about how that is handled:

- It is written **only when you copy a message**, and only for the person you were writing
  to at that moment. Nothing scans, harvests, or builds lists of people.
- It stores a name, a profile link, and the stage you set. It does not store their
  headline, their photo, their contact details, their employment history, or anything else
  from their profile.
- It never leaves your device, exactly like everything else here.
- You can delete any entry, or clear the whole log, from the Outreach tab.
- Most stages are set by you. The one exception: if you open your own connections page, the
  extension will move people you had recorded as *invited* to *accepted* when it sees them
  in that list. It reads the page only while you are looking at it, it never opens or
  refreshes anything on its own, and only people already in your log are matched — nobody
  is added to it from that page. You can switch this off from the Outreach tab.
- Nothing detects whether someone replied to you. That stage is always yours to set.

## What is read from LinkedIn

When you click the extension icon on a LinkedIn page, or press **Capture this page** or
**Detect from page**, the extension reads what is already visible on that page:

- On a job posting: the job title, company name, and the page URL.
- On a member profile or in a conversation: that person's displayed name and the URL of
  their profile.
- On your own network pages (your connections list, your sent invitations), while you are
  viewing them: the names and profile links shown on screen, used only to check whether
  anyone you already recorded contacting has since accepted your request.

This information is used to fill in your template. It is written to your device only if you
save the job. It is never transmitted.

The extension reads pages only under `https://www.linkedin.com/`. It cannot read any other
website.

## What is never done

- **No data is transmitted.** The extension makes no HTTP requests, opens no sockets, and
  contacts no server, including any server operated by the developer.
- **No analytics or telemetry.** No usage tracking, no crash reporting, no unique
  identifiers.
- **No third-party services.** No advertising networks, no data brokers, no SDKs.
- **No selling or sharing of data.** There is no data collected to sell or share.
- **No messages are sent.** The extension cannot send a LinkedIn message or a connection
  request. It places text on your clipboard; you paste and send it yourself.
- **No browsing history.** The extension does not have and does not request the `tabs`
  permission.

## Permissions and why they exist

| Permission | Purpose |
|---|---|
| `storage` | Saves your templates, profile, and captured jobs on your device. |
| `activeTab` | Reads the LinkedIn tab you are looking at, only when you click the extension icon. |
| `scripting` | Loads the page-reading script into a LinkedIn tab that was already open before the extension was installed or updated. |
| Access to `https://www.linkedin.com/*` | Restricts everything above to LinkedIn. |

## Your control over your data

- **View and edit** everything from the extension popup at any time.
- **Export** a JSON copy of your profile and templates from the Profile tab.
- **Delete** individual jobs, templates, or outreach entries — or use **Clear all** on the
  Outreach tab, or **Reset everything** to erase all stored data.
- **Uninstalling** the extension deletes everything it stored. Chrome removes the
  extension's local storage automatically; no copy is retained anywhere, because no copy
  was ever made.

There is no account to close and no deletion request to file, because there is nothing held
on our side to delete.

## Children

The extension is intended for adults seeking employment and is not directed at children
under 13. No data is knowingly collected from anyone.

## Changes to this policy

If a future version changes what is stored or introduces any network communication — for
example an optional account-based sync feature — this policy will be updated before that
version ships, and existing users will be notified inside the extension. Any such feature
will be opt-in. Continuing to use a version that predates the change is always an option;
Chrome lets you review permission changes before an update applies.

## Relationship to LinkedIn

Referral Sidekick is an independent tool. It is not affiliated with, endorsed by, or
sponsored by LinkedIn Corporation or Microsoft. "LinkedIn" is a trademark of LinkedIn
Corporation, used here only to describe what the extension works with.

Your use of LinkedIn remains governed by LinkedIn's own terms and privacy policy.

## Contact

Questions about this policy: **[add your contact email before publishing]**

---

<!--
BEFORE PUBLISHING:
1. Replace the contact email above.
2. Publish at a stable public URL and paste that URL into the Web Store listing.
3. Re-read this the moment the sync service in web-platform.md becomes real. Almost every
   statement on this page stops being true for a build that talks to a server.
-->
