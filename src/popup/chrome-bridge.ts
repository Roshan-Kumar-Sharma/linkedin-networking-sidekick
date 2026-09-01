const LINKEDIN_ORIGIN = "https://www.linkedin.com/";

/** Content scripts are declared for linkedin.com only, so everything else is a no-op. */
function isLinkedInTab(url?: string): boolean {
  return typeof url === "string" && url.startsWith(LINKEDIN_ORIGIN);
}

export async function getActiveLinkedInTab(): Promise<chrome.tabs.Tab | null> {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!activeTab?.id || !isLinkedInTab(activeTab.url)) {
    return null;
  }

  return activeTab;
}

/**
 * Talks to the content script on the active LinkedIn tab. A tab that was open
 * before the extension was installed or reloaded has no content script yet, so
 * the first failure is retried once after injecting it manually.
 */
export async function sendTabMessage<ResponseType>(message: unknown): Promise<ResponseType | null> {
  const tab = await getActiveLinkedInTab();

  if (!tab?.id) {
    return null;
  }

  try {
    return (await chrome.tabs.sendMessage(tab.id, message)) as ResponseType;
  } catch {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["job-content.js", "message-content.js"]
      });

      return (await chrome.tabs.sendMessage(tab.id, message)) as ResponseType;
    } catch {
      return null;
    }
  }
}

export async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    // Fall through to the legacy path below.
  }

  const scratch = document.createElement("textarea");
  scratch.value = text;
  scratch.setAttribute("readonly", "true");
  scratch.style.position = "fixed";
  scratch.style.opacity = "0";
  document.body.appendChild(scratch);
  scratch.select();

  const copied = document.execCommand("copy");
  document.body.removeChild(scratch);

  if (!copied) {
    throw new Error("The browser blocked clipboard access.");
  }
}

export function downloadJson(fileName: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = fileName;
  link.click();

  URL.revokeObjectURL(url);
}

/**
 * Opens a LinkedIn page in a normal, visible, foreground tab. This is the only
 * way the extension ever causes a LinkedIn page to load, and it happens because
 * the user pressed a button — never on a schedule, and never in the background.
 */
export async function openLinkedInPage(path: string): Promise<void> {
  await chrome.tabs.create({ url: `${LINKEDIN_ORIGIN}${path}`, active: true });
}
