# LinkedIn Semi-Auto Messaging Extension

## Goal
Build a local-only Chromium extension that helps speed up LinkedIn outreach after applying for jobs. The extension should capture job details from a LinkedIn job post, remember recent jobs, and fill employee or HR message templates into the LinkedIn composer without ever auto-sending the message.

## Core Features
- Save job details from a LinkedIn job page.
- Store recent jobs locally in newest-first order.
- Select an active job from the recent-jobs list.
- Maintain two editable templates:
  - Employee referral
  - HR interview / resume review
- Detect the recipient name from the active LinkedIn chat.
- Allow the recipient name to be edited before insertion.
- Fill the LinkedIn message composer with a rendered template.
- Keep send fully manual.

## Planned Architecture
- `React + TypeScript` popup UI for the main workflow.
- `Manifest V3` Chromium extension setup.
- `chrome.storage.local` for templates, recent jobs, and active job selection.
- `job-content` content script for LinkedIn job pages.
- `message-content` content script for LinkedIn messaging surfaces.
- `background` service worker for extension initialization.

## Data Model
- `JobContext`
  - `id`
  - `companyName`
  - `jobTitle`
  - `jobLink`
  - `capturedAt`
- `MessageTemplate`
  - `id`
  - `label`
  - `body`
  - `updatedAt`
- Supported placeholders:
  - `{{recipientName}}`
  - `{{companyName}}`
  - `{{jobTitle}}`
  - `{{jobRole}}`
  - `{{jobLink}}`

## User Workflow
1. Open a LinkedIn job post.
2. Use the inline helper or popup to save the job.
3. Open LinkedIn chat with an employee or HR contact.
4. Let the extension detect the recipient name.
5. Choose employee or HR template.
6. Fill the message into the composer.
7. Review and manually click `Send`.

## Fallback Behavior
- If LinkedIn selectors miss a field, the popup still shows editable inputs for:
  - Company name
  - Job title
  - Job link
- If recipient detection fails, the popup and inline helper let the user type the name manually.
- If no active job is selected, message fill is blocked with a clear instruction.

## Testing Checklist
- Save a job from a LinkedIn job page and verify the details are stored.
- Switch between multiple saved jobs and confirm the active job updates.
- Confirm templates persist after browser restart.
- Detect the recipient name from LinkedIn messaging.
- Edit the detected recipient name and fill both templates successfully.
- Verify that the extension never auto-sends the message.
- Verify fallback behavior when job extraction or recipient detection fails.

## Future Enhancements
- Add optional connection-invite note support.
- Add import/export for templates.
- Improve selector resilience if LinkedIn changes its DOM structure.
- Add a preview-only mode before filling the message composer.
