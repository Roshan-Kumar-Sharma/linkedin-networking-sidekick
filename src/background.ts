import { STORAGE_KEY } from "./shared/constants";
import type { ExtensionMessage } from "./shared/messages";
import {
  countReadyToMessage,
  ensureInitialized,
  getState,
  reconcileNetworkSnapshot
} from "./shared/storage";

const BADGE_BACKGROUND = "#3b53d6";

/**
 * The badge counts people who accepted and have not been messaged yet. It needs
 * no clearing: messaging someone moves them past `accepted`, so the count falls
 * on its own.
 */
async function refreshBadge(): Promise<void> {
  try {
    const state = await getState();
    const count = countReadyToMessage(state);

    await chrome.action.setBadgeText({ text: count ? String(count) : "" });
    await chrome.action.setBadgeBackgroundColor({ color: BADGE_BACKGROUND });
    await chrome.action.setTitle({
      title: count
        ? `Referral Sidekick — ${count} ready to message`
        : "Referral Sidekick"
    });
  } catch {
    // The badge is a convenience; never let it break the extension.
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void ensureInitialized().then(refreshBadge);
});

chrome.runtime.onStartup?.addListener(() => {
  void ensureInitialized().then(refreshBadge);
});

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  if (message.type !== "NETWORK_SNAPSHOT") {
    return undefined;
  }

  void reconcileNetworkSnapshot(message.payload)
    .then((state) => {
      sendResponse({ ok: true, newlyAccepted: state.networkSync.lastResult?.newlyAccepted ?? [] });
      return refreshBadge();
    })
    .catch(() => sendResponse({ ok: false }));

  // Keeps the message channel open for the async response above.
  return true;
});

// Any change to the log — a copy, a stage moved by hand, a snapshot — should be
// reflected on the badge.
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && STORAGE_KEY in changes) {
    void refreshBadge();
  }
});
