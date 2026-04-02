# LinkedIn Semi-Auto Messaging Extension

Local-only Chrome extension that captures LinkedIn job details and fills personalized employee or HR messages without auto-sending.

## Commands
- `npm install`
- `npm run typecheck`
- `npm run build`

## Load In Chrome
1. Run `npm run build`
2. Open `chrome://extensions`
3. Enable `Developer mode`
4. Click `Load unpacked`
5. Select the `dist` folder from this project

## Current Workflow
1. Open a LinkedIn job page and save the job from the inline helper or popup.
2. Open LinkedIn messaging with an employee or HR contact.
3. Use the popup or inline helper to fill the employee or HR template.
4. Review the message and click `Send` manually.

## Notes
- The extension stores everything locally with `chrome.storage.local`.
- No auto-send behavior is implemented.
- If LinkedIn changes its DOM, selectors in `src/linkedin` may need to be updated.
