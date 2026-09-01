import {
  extractJobDraft,
  extractProfileName,
  extractRecipientName,
  extractRecipientProfileUrl,
  getMessageComposer,
  isProfilePage
} from "../linkedin/extractors";
import type { ContextResponse, ExtensionMessage, RecipientResponse } from "../shared/messages";
import type { TabContext } from "../shared/types";

function readRecipientName(): string {
  if (isProfilePage(window.location.pathname)) {
    return extractProfileName(document) || extractRecipientName(document);
  }

  return extractRecipientName(document);
}

function readContext(): TabContext {
  const recipientName = readRecipientName();
  const recipientProfileUrl = extractRecipientProfileUrl(document, window.location.href);
  const hasComposer = Boolean(getMessageComposer(document));
  const pathname = window.location.pathname;

  const page: TabContext["page"] = pathname.startsWith("/jobs/")
    ? "job"
    : isProfilePage(pathname)
      ? "profile"
      : recipientName || hasComposer
        ? "message"
        : "other";

  return {
    page,
    hasComposer,
    recipientName,
    recipientProfileUrl,
    jobDraft: extractJobDraft(document, window.location.href)
  };
}

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  if (message.type === "PING_CONTEXT") {
    const response: ContextResponse = { ok: true, context: readContext() };
    sendResponse(response);
    return;
  }

  if (message.type === "GET_RECIPIENT_NAME") {
    const response: RecipientResponse = {
      ok: true,
      recipientName: readRecipientName(),
      recipientProfileUrl: extractRecipientProfileUrl(document, window.location.href)
    };
    sendResponse(response);
  }
});
