import { extractJobDraft, extractRecipientName, getMessageComposer } from "../linkedin/extractors";
import type {
  ContextResponse,
  ExtensionMessage,
  FillMessageResponse,
  RecipientResponse
} from "../shared/messages";
import { buildTemplateVariables, renderTemplate } from "../shared/template";
import { getActiveJob, getState } from "../shared/storage";

declare global {
  interface Window {
    __linkedinMessageHelperLoaded?: boolean;
    __linkedinMessageHelperRefreshTimer?: number;
  }
}

const ROOT_ID = "linkedin-message-helper-root";
const STYLE = `
  :host {
    all: initial;
  }

  .panel {
    position: fixed;
    right: 18px;
    bottom: 18px;
    z-index: 2147483647;
    width: 300px;
    font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    color: #102542;
  }

  .card {
    background: linear-gradient(180deg, #fff7ee 0%, #f4e7d3 100%);
    border: 1px solid rgba(125, 92, 39, 0.2);
    border-radius: 18px;
    box-shadow: 0 18px 34px rgba(16, 37, 66, 0.18);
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
    font-size: 14px;
    font-weight: 700;
    margin-bottom: 10px;
  }

  .label {
    display: block;
    font-size: 12px;
    margin-bottom: 6px;
    color: #455468;
  }

  .input {
    box-sizing: border-box;
    width: 100%;
    border-radius: 12px;
    border: 1px solid rgba(69, 84, 104, 0.26);
    padding: 10px 12px;
    font-size: 13px;
    margin-bottom: 10px;
    background: rgba(255, 255, 255, 0.9);
  }

  .job {
    font-size: 12px;
    line-height: 1.45;
    color: #455468;
    margin-bottom: 12px;
  }

  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .button {
    appearance: none;
    border: 0;
    border-radius: 999px;
    background: #0a66c2;
    color: white;
    font-size: 12px;
    font-weight: 700;
    padding: 10px 12px;
    cursor: pointer;
  }

  .button.alt {
    background: #8a5a14;
  }

  .button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .status {
    min-height: 18px;
    margin-top: 10px;
    font-size: 12px;
    color: #455468;
  }
`;

interface HelperElements {
  root: HTMLDivElement;
  recipientInput: HTMLInputElement;
  jobLabel: HTMLDivElement;
  employeeButton: HTMLButtonElement;
  hrButton: HTMLButtonElement;
  status: HTMLDivElement;
}

let helperElements: HelperElements | null = null;
let recipientManuallyEdited = false;

function isExtensionContextInvalidated(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : typeof error === "string" ? error : "";

  return /extension context invalidated/i.test(message);
}

function teardown(): void {
  if (window.__linkedinMessageHelperRefreshTimer) {
    window.clearInterval(window.__linkedinMessageHelperRefreshTimer);
    window.__linkedinMessageHelperRefreshTimer = undefined;
  }

  const existingRoot = document.getElementById(ROOT_ID);

  if (existingRoot) {
    existingRoot.remove();
  }

  helperElements = null;
  recipientManuallyEdited = false;
  window.__linkedinMessageHelperLoaded = false;
}

function normalizeLineBreaks(value: string): string {
  return value.replace(/\r\n/g, "\n");
}

function focusComposer(composer: HTMLElement): void {
  composer.focus();

  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(composer);
  range.collapse(false);
  selection?.removeAllRanges();
  selection?.addRange(range);
}

function setComposerPlainText(composer: HTMLElement, message: string): void {
  const normalizedMessage = normalizeLineBreaks(message);
  focusComposer(composer);

  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(composer);
  selection?.removeAllRanges();
  selection?.addRange(range);

  const inserted = document.execCommand("insertText", false, normalizedMessage);

  if (!inserted) {
    composer.innerHTML = "";

    for (const line of normalizedMessage.split("\n")) {
      const paragraph = document.createElement("p");
      paragraph.textContent = line;
      if (!line) {
        paragraph.append(document.createElement("br"));
      }
      composer.append(paragraph);
    }
  }

  composer.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      cancelable: true,
      inputType: "insertText",
      data: normalizedMessage
    })
  );

  focusComposer(composer);
}

async function fillInlineTemplate(templateId: "employee" | "hr"): Promise<void> {
  const elements = ensureHelper();

  try {
    const state = await getState();
    const activeJob = getActiveJob(state);
    const recipientName = elements.recipientInput.value.trim();
    const composer = getMessageComposer(document);

    if (!activeJob) {
      elements.status.textContent = "Choose or save a job from the popup first.";
      return;
    }

    if (!composer) {
      elements.status.textContent = "Open a LinkedIn message composer first.";
      return;
    }

    if (!recipientName) {
      elements.status.textContent = "Add the recipient name before filling the message.";
      return;
    }

    const template = state.templates[templateId];
    const message = renderTemplate(template.body, buildTemplateVariables(activeJob, recipientName));
    setComposerPlainText(composer, message);
    elements.status.textContent = "Message inserted. Review it and click Send manually.";
  } catch (error) {
    if (isExtensionContextInvalidated(error)) {
      teardown();
      return;
    }

    elements.status.textContent =
      error instanceof Error ? error.message : "Unable to fill the message right now.";
  }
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
    <div class="panel">
      <div class="card">
        <div class="eyebrow">Message helper</div>
        <div class="title">LinkedIn message fill</div>
        <label class="label" for="recipient-name">Recipient name</label>
        <input id="recipient-name" class="input" type="text" placeholder="Recipient name" />
        <div class="job"></div>
        <div class="actions">
          <button class="button" type="button">Employee</button>
          <button class="button alt" type="button">HR</button>
        </div>
        <div class="status"></div>
      </div>
    </div>
  `;

  const recipientInput = shadowRoot.querySelector<HTMLInputElement>(".input");
  const jobLabel = shadowRoot.querySelector<HTMLDivElement>(".job");
  const buttons = shadowRoot.querySelectorAll<HTMLButtonElement>(".button");
  const status = shadowRoot.querySelector<HTMLDivElement>(".status");

  if (!recipientInput || buttons.length !== 2 || !jobLabel || !status) {
    throw new Error("Failed to render message helper panel.");
  }

  const [employeeButton, hrButton] = Array.from(buttons);

  recipientInput.addEventListener("input", () => {
    recipientManuallyEdited = true;
  });

  employeeButton.addEventListener("click", () => {
    void fillInlineTemplate("employee");
  });

  hrButton.addEventListener("click", () => {
    void fillInlineTemplate("hr");
  });

  document.documentElement.append(root);

  helperElements = {
    root,
    recipientInput,
    jobLabel,
    employeeButton,
    hrButton,
    status
  };

  return helperElements;
}

async function refreshHelper(): Promise<void> {
  const elements = ensureHelper();
  const composer = getMessageComposer(document);
  const detectedRecipient = extractRecipientName(document);
  const state = await getState();
  const activeJob = getActiveJob(state);

  if (!composer) {
    elements.root.style.display = "none";
    return;
  }

  elements.root.style.display = "block";
  elements.jobLabel.textContent = activeJob
    ? `Using: ${activeJob.jobTitle} at ${activeJob.companyName}`
    : "No active job selected yet. Save or choose one from the popup.";

  if (!recipientManuallyEdited) {
    elements.recipientInput.value = detectedRecipient;
  }

  const enabled = Boolean(activeJob);
  elements.employeeButton.disabled = !enabled;
  elements.hrButton.disabled = !enabled;
}

chrome.storage.onChanged.addListener(() => {
  void refreshHelperSafely();
});

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  if (message.type === "PING_CONTEXT") {
    const response: ContextResponse = {
      ok: true,
      context: {
        page: window.location.pathname.startsWith("/jobs/")
          ? "job"
          : getMessageComposer(document)
            ? "message"
            : "other",
        hasComposer: Boolean(getMessageComposer(document)),
        recipientName: extractRecipientName(document),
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
    return;
  }

  if (message.type === "FILL_MESSAGE") {
    const composer = getMessageComposer(document);

    if (!composer) {
      const response: FillMessageResponse = {
        ok: false,
        error: "Open a LinkedIn message composer first."
      };
      sendResponse(response);
      return;
    }

    setComposerPlainText(composer, message.payload.message);
    const response: FillMessageResponse = { ok: true };
    sendResponse(response);
    return;
  }
});

async function refreshHelperSafely(): Promise<void> {
  try {
    await refreshHelper();
  } catch (error) {
    if (isExtensionContextInvalidated(error)) {
      teardown();
      return;
    }

    throw error;
  }
}

if (!window.__linkedinMessageHelperLoaded) {
  window.__linkedinMessageHelperLoaded = true;
  void refreshHelperSafely();
  window.__linkedinMessageHelperRefreshTimer = window.setInterval(() => {
    void refreshHelperSafely();
  }, 2000);
} else {
  teardown();
  window.__linkedinMessageHelperLoaded = true;
  void refreshHelperSafely();
  window.__linkedinMessageHelperRefreshTimer = window.setInterval(() => {
    void refreshHelperSafely();
  }, 2000);
}
