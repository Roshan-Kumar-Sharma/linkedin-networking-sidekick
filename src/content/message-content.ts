import { extractJobDraft, extractRecipientName, getMessageComposer } from "../linkedin/extractors";
import type { ContextResponse, ExtensionMessage, RecipientResponse } from "../shared/messages";

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  if (message.type === "PING_CONTEXT") {
    const recipientName = extractRecipientName(document);
    const response: ContextResponse = {
      ok: true,
      context: {
        page: window.location.pathname.startsWith("/jobs/")
          ? "job"
          : recipientName || getMessageComposer(document)
            ? "message"
            : "other",
        hasComposer: Boolean(getMessageComposer(document)),
        recipientName,
        jobDraft: extractJobDraft(document, window.location.href)
      }
    };
    sendResponse(response);
    return;
  }

  if (message.type === "GET_RECIPIENT_NAME") {
    const response: RecipientResponse = {
      ok: true,
      recipientName: extractRecipientName(document)
    };
    sendResponse(response);
  }
});
