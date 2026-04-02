import { extractJobDraft } from "../linkedin/extractors";
import type { ExtensionMessage } from "../shared/messages";
import { saveJobDraft } from "../shared/storage";
import type { JobDraft } from "../shared/types";

declare global {
  interface Window {
    __linkedinJobHelperLoaded?: boolean;
    __linkedinJobHelperRefreshTimer?: number;
  }
}

const ROOT_ID = "linkedin-job-helper-root";
const STYLE = `
  :host {
    all: initial;
  }

  .wrapper {
    position: fixed;
    top: 88px;
    right: 20px;
    z-index: 2147483647;
    width: 250px;
    font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    color: #102542;
  }

  .card {
    background: linear-gradient(180deg, #fffef6 0%, #f7f0db 100%);
    border: 1px solid rgba(125, 92, 39, 0.18);
    border-radius: 16px;
    box-shadow: 0 14px 30px rgba(16, 37, 66, 0.18);
    padding: 14px;
  }

  .eyebrow {
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #8a5a14;
    margin-bottom: 6px;
  }

  .title {
    font-size: 13px;
    line-height: 1.45;
    font-weight: 700;
    margin-bottom: 10px;
  }

  .meta {
    font-size: 12px;
    line-height: 1.45;
    color: #455468;
    margin-bottom: 12px;
  }

  .button {
    appearance: none;
    border: 0;
    width: 100%;
    border-radius: 999px;
    background: #166534;
    color: white;
    font-size: 13px;
    font-weight: 700;
    padding: 10px 12px;
    cursor: pointer;
  }

  .button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .status {
    margin-top: 10px;
    font-size: 12px;
    color: #455468;
    min-height: 18px;
  }
`;

interface HelperElements {
  root: HTMLDivElement;
  cardTitle: HTMLDivElement;
  cardMeta: HTMLDivElement;
  saveButton: HTMLButtonElement;
  status: HTMLDivElement;
}

let helperElements: HelperElements | null = null;
let currentDraft: JobDraft | null = null;

function teardown(): void {
  if (window.__linkedinJobHelperRefreshTimer) {
    window.clearInterval(window.__linkedinJobHelperRefreshTimer);
    window.__linkedinJobHelperRefreshTimer = undefined;
  }

  const existingRoot = document.getElementById(ROOT_ID);

  if (existingRoot) {
    existingRoot.remove();
  }

  helperElements = null;
  currentDraft = null;
  window.__linkedinJobHelperLoaded = false;
}

function ensureHelper(): HelperElements {
  if (helperElements) {
    return helperElements;
  }

  document.getElementById(ROOT_ID)?.remove();

  const root = document.createElement("div");
  root.id = ROOT_ID;

  const shadowRoot = root.attachShadow({ mode: "open" });
  shadowRoot.innerHTML = `
    <style>${STYLE}</style>
    <div class="wrapper">
      <div class="card">
        <div class="eyebrow">Job helper</div>
        <div class="title"></div>
        <div class="meta"></div>
        <button class="button" type="button">Save job</button>
        <div class="status"></div>
      </div>
    </div>
  `;

  const cardTitle = shadowRoot.querySelector<HTMLDivElement>(".title");
  const cardMeta = shadowRoot.querySelector<HTMLDivElement>(".meta");
  const saveButton = shadowRoot.querySelector<HTMLButtonElement>(".button");
  const status = shadowRoot.querySelector<HTMLDivElement>(".status");

  if (!cardTitle || !cardMeta || !saveButton || !status) {
    throw new Error("Failed to render job helper panel.");
  }

  saveButton.addEventListener("click", async () => {
    if (!currentDraft || !currentDraft.companyName || !currentDraft.jobTitle || !currentDraft.jobLink) {
      status.textContent = "Complete job details in the popup if this page is missing fields.";
      return;
    }

    try {
      await saveJobDraft(currentDraft);
      status.textContent = "Saved. This job is now your active selection.";
    } catch (error) {
      status.textContent =
        error instanceof Error ? error.message : "Unable to save job details from this page.";
    }
  });

  document.documentElement.append(root);

  helperElements = {
    root,
    cardTitle,
    cardMeta,
    saveButton,
    status
  };

  return helperElements;
}

function refreshHelper(): void {
  const elements = ensureHelper();
  currentDraft = extractJobDraft(document, window.location.href);

  if (!currentDraft) {
    elements.root.style.display = "none";
    return;
  }

  elements.root.style.display = "block";
  elements.cardTitle.textContent = currentDraft.jobTitle || "LinkedIn job detected";
  elements.cardMeta.textContent =
    currentDraft.companyName || "Company name not found. You can finish it from the popup.";
  elements.saveButton.disabled = !(currentDraft.companyName && currentDraft.jobTitle && currentDraft.jobLink);
}

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  if (message.type === "GET_JOB_DRAFT") {
    sendResponse({
      ok: true,
      jobDraft: extractJobDraft(document, window.location.href)
    });
    return;
  }
});

if (!window.__linkedinJobHelperLoaded) {
  window.__linkedinJobHelperLoaded = true;
  refreshHelper();
  window.__linkedinJobHelperRefreshTimer = window.setInterval(refreshHelper, 2000);
} else {
  teardown();
  window.__linkedinJobHelperLoaded = true;
  refreshHelper();
  window.__linkedinJobHelperRefreshTimer = window.setInterval(refreshHelper, 2000);
}
