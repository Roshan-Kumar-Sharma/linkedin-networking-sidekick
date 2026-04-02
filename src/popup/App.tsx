import { useEffect, useMemo, useState } from "react";
import type { ContextResponse, FillMessageResponse, JobDraftResponse } from "../shared/messages";
import { buildTemplateVariables, renderTemplate } from "../shared/template";
import { ensureInitialized, getActiveJob, getState, saveJobDraft, saveTemplates, setActiveJob } from "../shared/storage";
import type { ExtensionState, JobDraft, JobContext, TabContext, TemplateId } from "../shared/types";

interface StatusState {
  tone: "neutral" | "success" | "error";
  text: string;
}

const emptyDraft: JobDraft = {
  companyName: "",
  jobTitle: "",
  jobLink: ""
};

function isLinkedInTab(url?: string): boolean {
  return typeof url === "string" && url.startsWith("https://www.linkedin.com/");
}

async function getActiveLinkedInTab(): Promise<chrome.tabs.Tab | null> {
  const [activeTab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  if (!activeTab?.id || !isLinkedInTab(activeTab.url)) {
    return null;
  }

  return activeTab;
}

async function injectContentScripts(tabId: number): Promise<void> {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["job-content.js", "message-content.js"]
  });
}

async function sendTabMessage<ResponseType>(message: unknown): Promise<ResponseType | null> {
  const tab = await getActiveLinkedInTab();

  if (!tab?.id) {
    return null;
  }

  try {
    return (await chrome.tabs.sendMessage(tab.id, message)) as ResponseType;
  } catch {
    try {
      await injectContentScripts(tab.id);
      return (await chrome.tabs.sendMessage(tab.id, message)) as ResponseType;
    } catch {
      return null;
    }
  }
}

function formatJobLabel(job: JobContext): string {
  return `${job.jobTitle} at ${job.companyName}`;
}

export function App() {
  const [extensionState, setExtensionState] = useState<ExtensionState | null>(null);
  const [tabContext, setTabContext] = useState<TabContext>({
    page: "other",
    hasComposer: false,
    recipientName: "",
    jobDraft: null
  });
  const [jobDraft, setJobDraft] = useState<JobDraft>(emptyDraft);
  const [recipientName, setRecipientName] = useState("");
  const [templates, setTemplates] = useState<Record<TemplateId, string>>({
    employee: "",
    hr: ""
  });
  const [status, setStatus] = useState<StatusState>({
    tone: "neutral",
    text: "Open a LinkedIn job page to save a role, then open chat to fill a message."
  });
  const [busy, setBusy] = useState(false);

  async function refreshState(): Promise<void> {
    const [state, contextResponse] = await Promise.all([
      getState(),
      sendTabMessage<ContextResponse>({ type: "PING_CONTEXT" })
    ]);

    const activeJob = getActiveJob(state);
    const resolvedContext = contextResponse?.ok
      ? contextResponse.context
      : {
          page: "other" as const,
          hasComposer: false,
          recipientName: "",
          jobDraft: null
        };

    setExtensionState(state);
    setTemplates({
      employee: state.templates.employee.body,
      hr: state.templates.hr.body
    });
    setTabContext(resolvedContext);
    setRecipientName(resolvedContext.recipientName);
    setJobDraft(resolvedContext.jobDraft ?? activeJob ?? emptyDraft);
  }

  useEffect(() => {
    void ensureInitialized().then(() => {
      void refreshState();
    });
  }, []);

  const activeJob = useMemo(() => {
    if (!extensionState) {
      return null;
    }

    return getActiveJob(extensionState);
  }, [extensionState]);

  const previewText = useMemo(() => {
    if (!activeJob || !recipientName.trim()) {
      return "";
    }

    return renderTemplate(
      templates.employee,
      buildTemplateVariables(activeJob, recipientName.trim())
    );
  }, [activeJob, recipientName, templates.employee]);

  async function handleSaveTemplates(): Promise<void> {
    setBusy(true);

    try {
      const state = await saveTemplates(templates);
      setExtensionState(state);
      setStatus({
        tone: "success",
        text: "Templates saved locally in the extension."
      });
    } catch (error) {
      setStatus({
        tone: "error",
        text: error instanceof Error ? error.message : "Unable to save templates."
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveJob(): Promise<void> {
    setBusy(true);

    try {
      const state = await saveJobDraft(jobDraft);
      setExtensionState(state);
      setStatus({
        tone: "success",
        text: "Job saved and selected as the active job."
      });
    } catch (error) {
      setStatus({
        tone: "error",
        text: error instanceof Error ? error.message : "Unable to save the current job."
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleUsePageJob(): Promise<void> {
    const response = await sendTabMessage<JobDraftResponse>({ type: "GET_JOB_DRAFT" });
    const draft = response?.ok ? response.jobDraft : null;

    if (!draft) {
      setStatus({
        tone: "error",
        text: "No job details were detected on the active LinkedIn tab. Open the job post tab or enter the fields manually."
      });
      return;
    }

    setJobDraft(draft);
    setStatus({
      tone: "neutral",
      text: "Current page details loaded. Review them and save the job."
    });
  }

  async function handleSelectJob(jobId: string): Promise<void> {
    const state = await setActiveJob(jobId);
    setExtensionState(state);
  }

  async function handleFillMessage(templateId: TemplateId): Promise<void> {
    if (!activeJob) {
      setStatus({
        tone: "error",
        text: "Save or select a job before filling a message."
      });
      return;
    }

    if (!recipientName.trim()) {
      setStatus({
        tone: "error",
        text: "Add the recipient name before filling the message."
      });
      return;
    }

    setBusy(true);

    try {
      const finalMessage = renderTemplate(
        templates[templateId],
        buildTemplateVariables(activeJob, recipientName.trim())
      );
      const response = await sendTabMessage<FillMessageResponse>({
        type: "FILL_MESSAGE",
        payload: { message: finalMessage }
      });

      if (!response?.ok) {
        throw new Error(response?.error || "Unable to access a LinkedIn message composer.");
      }

      setStatus({
        tone: "success",
        text: "Message inserted into LinkedIn. Review it and click Send manually."
      });
    } catch (error) {
      setStatus({
        tone: "error",
        text: error instanceof Error ? error.message : "Unable to fill the message."
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="popup-shell">
      <section className="hero-card">
        <p className="eyebrow">LinkedIn helper</p>
        <h1>Semi-auto message workflow</h1>
        <p className="hero-copy">
          Save a job from LinkedIn, choose the active role, then fill an employee or HR
          message without auto-sending.
        </p>
        <div className={`status-banner ${status.tone}`}>{status.text}</div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="section-label">Recent Jobs</p>
            <h2>Capture and select job context</h2>
          </div>
          <button type="button" className="ghost-button" onClick={() => void refreshState()}>
            Refresh
          </button>
        </div>

        <div className="form-grid">
          <label>
            Company name
            <input
              value={jobDraft.companyName}
              onChange={(event) =>
                setJobDraft((current) => ({ ...current, companyName: event.target.value }))
              }
              placeholder="Example: OpenAI"
            />
          </label>
          <label>
            Job title
            <input
              value={jobDraft.jobTitle}
              onChange={(event) =>
                setJobDraft((current) => ({ ...current, jobTitle: event.target.value }))
              }
              placeholder="Example: Frontend Engineer"
            />
          </label>
          <label className="full-width">
            Job link
            <input
              value={jobDraft.jobLink}
              onChange={(event) =>
                setJobDraft((current) => ({ ...current, jobLink: event.target.value }))
              }
              placeholder="https://www.linkedin.com/jobs/..."
            />
          </label>
        </div>

        <div className="inline-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => void handleUsePageJob()}
            disabled={busy}
          >
            Load current page details
          </button>
          <button
            type="button"
            className="primary-button"
            onClick={() => void handleSaveJob()}
            disabled={busy}
          >
            Save job
          </button>
        </div>

        <div className="context-chip-row">
          <span className="context-chip">
            Tab: {tabContext.page === "job" ? "job page" : tabContext.page === "message" ? "message" : "other"}
          </span>
          <span className="context-chip">
            Composer: {tabContext.hasComposer ? "ready" : "not detected"}
          </span>
        </div>

        <div className="jobs-list">
          {extensionState?.jobs.length ? (
            extensionState.jobs.map((job) => {
              const selected = job.id === extensionState.activeJobId;

              return (
                <button
                  type="button"
                  key={job.id}
                  className={`job-item ${selected ? "selected" : ""}`}
                  onClick={() => void handleSelectJob(job.id)}
                >
                  <span>{formatJobLabel(job)}</span>
                  <small>{new Date(job.capturedAt).toLocaleString()}</small>
                </button>
              );
            })
          ) : (
            <div className="empty-state">No jobs saved yet.</div>
          )}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="section-label">Templates</p>
            <h2>Edit your reusable message drafts</h2>
          </div>
          <button
            type="button"
            className="primary-button"
            onClick={() => void handleSaveTemplates()}
            disabled={busy}
          >
            Save templates
          </button>
        </div>

        <label>
          Employee referral template
          <textarea
            value={templates.employee}
            onChange={(event) =>
              setTemplates((current) => ({ ...current, employee: event.target.value }))
            }
          />
        </label>

        <label>
          HR interview / resume review template
          <textarea
            value={templates.hr}
            onChange={(event) => setTemplates((current) => ({ ...current, hr: event.target.value }))}
          />
        </label>

        <p className="helper-copy">
          Placeholders: {`{{recipientName}}`} {`{{companyName}}`} {`{{jobTitle}}`} {`{{jobRole}}`} {`{{jobLink}}`}
        </p>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="section-label">Fill Message</p>
            <h2>Insert a personalized LinkedIn message</h2>
          </div>
        </div>

        <label>
          Recipient name
          <input
            value={recipientName}
            onChange={(event) => setRecipientName(event.target.value)}
            placeholder="Detected from the active LinkedIn chat"
          />
        </label>

        <div className="active-job-box">
          {activeJob ? (
            <>
              <strong>Active job</strong>
              <span>{formatJobLabel(activeJob)}</span>
            </>
          ) : (
            <span>No active job selected yet.</span>
          )}
        </div>

        <div className="inline-actions">
          <button
            type="button"
            className="primary-button"
            onClick={() => void handleFillMessage("employee")}
            disabled={busy}
          >
            Fill employee message
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => void handleFillMessage("hr")}
            disabled={busy}
          >
            Fill HR message
          </button>
        </div>

        <label>
          Preview
          <textarea value={previewText} readOnly className="preview-box" />
        </label>
      </section>
    </main>
  );
}
