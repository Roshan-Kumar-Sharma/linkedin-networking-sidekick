import { extractJobDraft } from "../linkedin/extractors";
import type { ExtensionMessage } from "../shared/messages";

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  if (message.type === "GET_JOB_DRAFT") {
    sendResponse({
      ok: true,
      jobDraft: extractJobDraft(document, window.location.href)
    });
  }
});
