# Templates

A template is plain text with `{{placeholders}}`. When you press **Copy**, every
placeholder is replaced and the result goes to your clipboard.

## Placeholder reference

### From the person you are messaging

| Placeholder | Value |
|---|---|
| `{{recipientName}}` | Full name, e.g. `Priya Raman Iyer` |
| `{{recipientFirstName}}` | First name only, e.g. `Priya` |

Use `{{recipientFirstName}}` in greetings. `Hi Priya Raman Iyer,` reads like a mail merge,
because it is one.

### From the saved job

| Placeholder | Value |
|---|---|
| `{{companyName}}` | `Acme Corp` |
| `{{jobTitle}}` | `Senior Backend Engineer` |
| `{{jobLink}}` | `https://www.linkedin.com/jobs/view/1234567890` |

### From your profile

| Placeholder | Profile field |
|---|---|
| `{{myName}}` | Full name |
| `{{myHeadline}}` | Headline |
| `{{myYearsOfExperience}}` | Years of experience |
| `{{mySkills}}` | Primary skills |
| `{{myEmail}}` | Email |
| `{{myPhone}}` | Phone |
| `{{myLinkedIn}}` | LinkedIn URL |
| `{{myResume}}` | Resume link |
| `{{myPortfolio}}` | Portfolio |
| `{{myGithub}}` | GitHub |
| `{{myIntroVideo}}` | Intro video |

### Your own

Add a custom field on the **Profile** tab. The name you give it becomes the placeholder —
a field named `noticePeriod` is written `{{noticePeriod}}`. Letters, numbers, and
underscores only.

Useful ones: notice period, visa status, earliest start date, calendar booking link,
salary expectation, referral bonus note.

## How substitution behaves

- **Whitespace inside the braces is fine.** `{{ myName }}` and `{{myName}}` are the same.
- **A blank value substitutes to nothing.** If your resume link is empty, `{{myResume}}`
  becomes an empty string — and the Compose tab warns you before you copy.
- **An unrecognised placeholder is left alone.** `{{jobTtile}}` stays as literal
  `{{jobTtile}}` in the preview. This is deliberate: a visible typo gets fixed, a silent
  empty string gets sent to a hiring manager.

The Compose tab distinguishes the two cases:

> **Blank placeholders:** `{{myResume}}` — Fill them in Profile

means the placeholder is real but your profile field is empty.

> **Unknown placeholders:** `{{jobTtile}}` — these will be sent as-is

means it matches nothing. Fix the spelling, or add a custom field with that name.

## Legacy aliases

Templates written against the 0.1.x placeholder names keep working. These all resolve:

| Alias | Canonical |
|---|---|
| `{{name}}`, `{{recipient}}`, `{{recipient_name}}` | `{{recipientName}}` |
| `{{firstName}}`, `{{first_name}}` | `{{recipientFirstName}}` |
| `{{company}}`, `{{company_name}}` | `{{companyName}}` |
| `{{job_position}}`, `{{jobRole}}`, `{{job_title}}`, `{{role}}`, `{{position}}` | `{{jobTitle}}` |
| `{{job_link}}`, `{{jobUrl}}`, `{{job_url}}` | `{{jobLink}}` |
| `{{fullName}}`, `{{my_name}}`, `{{sender}}` | `{{myName}}` |
| `{{resume}}`, `{{resumeLink}}`, `{{resume_link}}` | `{{myResume}}` |
| `{{email}}`, `{{phone}}`, `{{linkedin}}`, `{{github}}`, `{{portfolio}}` | the matching `{{my…}}` |
| `{{skills}}`, `{{experience}}`, `{{headline}}` | the matching `{{my…}}` |

The full list is `ALIASES` in `src/shared/template.ts`. New templates should use the
canonical names — the aliases exist so upgrades never break, not as a second vocabulary to
maintain.

## Template categories

| Category | Effect |
|---|---|
| Connection note | Turns on the 300-character counter and over-limit warning |
| Referral, Recruiter / HR, Follow-up, Custom | Labelling only |

## Writing templates that get replies

The starter templates are a floor, not a ceiling. What actually moves the reply rate:

**Keep connection notes under 300 characters.** LinkedIn silently truncates past that. The
counter turns red before you paste. Also note that LinkedIn limits how many personalised
invitations free accounts can send per month — spend them on people who can actually refer
you.

**Say the specific thing.** A note that could have been sent to any of 200 companies reads
like it was. One concrete sentence about the team, the product, or the posting outperforms
three paragraphs of your background.

**Ask for one thing.** "Would you be open to referring me?" is answerable. "I'd love to
connect and learn more about opportunities" is not.

**Give them an easy no.** "Completely understand if you'd rather not" measurably raises
reply rates, because it lowers the cost of engaging at all.

**Front-load the link.** Recruiters triage in seconds. The job link and resume link should
be findable without scrolling.

**Make separate templates per role family.** A backend template and a data template that
each name real, relevant systems beat one generic template with `{{mySkills}}` doing all
the work. Templates are cheap — use **Duplicate** and edit.

## Preview before you trust it

The Compose tab preview is exactly what lands on your clipboard, character for character.
Read it once for a new template. Placeholder bugs are obvious in the preview and
embarrassing in someone's inbox.
