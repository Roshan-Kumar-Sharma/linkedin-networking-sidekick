import { extractNetworkPeople, networkPageKind } from "../linkedin/extractors";
import type { ExtensionMessage } from "../shared/messages";
import type { NetworkSnapshot } from "../shared/types";

/**
 * Watches the user's own network pages while they are looking at them.
 *
 * This script is strictly an observer. It never navigates, never fetches, and
 * never clicks — it reads what LinkedIn has already rendered on a page the user
 * chose to open, and reports it to the service worker. See docs/compliance.md
 * for why that distinction is the whole ballgame.
 */

const SETTLE_MS = 900;
/** Stop watching after this long, so a tab left open all day is not re-reading forever. */
const WATCH_WINDOW_MS = 5 * 60 * 1000;

const reported = new Set<string>();
let settleTimer: number | undefined;
let observer: MutationObserver | undefined;
let stopAt = 0;

function sendSnapshot(): void {
  const kind = networkPageKind(window.location.pathname);

  if (!kind) {
    return;
  }

  const people = extractNetworkPeople(document, window.location.pathname) ?? [];
  // Only report people not already sent during this page view. These lists grow
  // as the user scrolls, so re-reading is expected and re-sending is waste.
  const fresh = people.filter((person) => !reported.has(person.profileUrl));

  if (!fresh.length) {
    return;
  }

  for (const person of fresh) {
    reported.add(person.profileUrl);
  }

  const snapshot: NetworkSnapshot = {
    kind,
    people: fresh,
    capturedAt: new Date().toISOString()
  };

  const message: ExtensionMessage = { type: "NETWORK_SNAPSHOT", payload: snapshot };

  // The service worker may be asleep or the extension mid-reload. A failed
  // report is not worth surfacing on a page the user is only browsing.
  void chrome.runtime.sendMessage(message).catch(() => undefined);
}

function scheduleSnapshot(): void {
  if (Date.now() > stopAt) {
    observer?.disconnect();
    return;
  }

  window.clearTimeout(settleTimer);
  settleTimer = window.setTimeout(sendSnapshot, SETTLE_MS);
}

function start(): void {
  if (!networkPageKind(window.location.pathname)) {
    observer?.disconnect();
    return;
  }

  reported.clear();
  stopAt = Date.now() + WATCH_WINDOW_MS;
  scheduleSnapshot();

  observer?.disconnect();
  observer = new MutationObserver(scheduleSnapshot);
  observer.observe(document.body, { childList: true, subtree: true });
}

// LinkedIn is a single-page app, so navigating into /mynetwork/ never reloads
// the document. Watch the path rather than patching the history API.
let lastPath = window.location.pathname;

window.setInterval(() => {
  if (window.location.pathname !== lastPath) {
    lastPath = window.location.pathname;
    start();
  }
}, 1000);

start();
