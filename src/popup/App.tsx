import { useEffect, useMemo, useState } from "react";
import { ComposeTab } from "./components/ComposeTab";
import { JobsTab } from "./components/JobsTab";
import { Onboarding } from "./components/Onboarding";
import { ProfileTab } from "./components/ProfileTab";
import { TemplatesTab } from "./components/TemplatesTab";
import { copyToClipboard, downloadJson, sendTabMessage } from "./chrome-bridge";
import type { ContextResponse, JobDraftResponse, RecipientResponse } from "../shared/messages";
import {
  buildBackup,
  clearJobs,
  completeOnboarding,
  createTemplate,
  deleteJob,
  deleteTemplate,
  duplicateTemplate,
  ensureInitialized,
  getActiveJob,
  getActiveTemplate,
  restoreBackup,
  resetEverything,
  saveJobDraft,
  saveProfile,
  setActiveJob,
  setActiveTemplate,
  updateTemplate
} from "../shared/storage";
import type {
  ExtensionState,
  JobDraft,
  TabContext,
  TemplateCategory,
  UserProfile
} from "../shared/types";

type TabId = "compose" | "templates" | "jobs" | "profile";

interface Status {
  tone: "neutral" | "success" | "error";
  text: string;
}

const TABS: { id: TabId; label: string }[] = [
  { id: "compose", label: "Compose" },
  { id: "templates", label: "Templates" },
  { id: "jobs", label: "Jobs" },
  { id: "profile", label: "Profile" }
];

const EMPTY_DRAFT: JobDraft = { companyName: "", jobTitle: "", jobLink: "" };
const EMPTY_CONTEXT: TabContext = {
  page: "other",
  hasComposer: false,
  recipientName: "",
  jobDraft: null
};

export function App() {
  const [state, setState] = useState<ExtensionState | null>(null);
  const [tabContext, setTabContext] = useState<TabContext>(EMPTY_CONTEXT);
  const [activeTab, setActiveTab] = useState<TabId>("compose");
  const [recipientName, setRecipientName] = useState("");
  const [jobDraft, setJobDraft] = useState<JobDraft>(EMPTY_DRAFT);
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      const initial = await ensureInitialized();
      setState(initial);

      const response = await sendTabMessage<ContextResponse>({ type: "PING_CONTEXT" });
      const context = response?.ok ? response.context : EMPTY_CONTEXT;

      setTabContext(context);
      setRecipientName(context.recipientName);

      if (context.jobDraft) {
        setJobDraft(context.jobDraft);
      }
    })();
  }, []);

  const activeJob = useMemo(() => (state ? getActiveJob(state) : null), [state]);
  const activeTemplate = useMemo(() => (state ? getActiveTemplate(state) : null), [state]);

  /**
   * Every mutation funnels through here so a thrown storage error always ends up
   * in the status bar instead of an unhandled rejection in the popup console.
   */
  async function run(
    action: () => Promise<ExtensionState>,
    successText?: string
  ): Promise<void> {
    setBusy(true);

    try {
      setState(await action());

      if (successText) {
        setStatus({ tone: "success", text: successText });
      }
    } catch (error) {
      setStatus({
        tone: "error",
        text: error instanceof Error ? error.message : "Something went wrong."
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleDetectRecipient(): Promise<void> {
    const response = await sendTabMessage<RecipientResponse>({ type: "GET_RECIPIENT_NAME" });
    const detected = response?.ok ? response.recipientName.trim() : "";

    if (!detected) {
      setStatus({
        tone: "error",
        text: "No name found. Open the person's profile or your chat with them, then try again."
      });
      return;
    }

    setRecipientName(detected);
    setStatus({ tone: "success", text: `Recipient set to ${detected}.` });
  }

  async function handleCaptureJob(): Promise<void> {
    const response = await sendTabMessage<JobDraftResponse>({ type: "GET_JOB_DRAFT" });
    const draft = response?.ok ? response.jobDraft : null;

    if (!draft) {
      setStatus({
        tone: "error",
        text: "No job details found on this tab. Open the job post, or add it by hand under Jobs."
      });
      return;
    }

    setJobDraft(draft);
    await run(() => saveJobDraft(draft), `Saved ${draft.jobTitle} at ${draft.companyName}.`);
  }

  async function handleCopy(message: string): Promise<void> {
    setBusy(true);

    try {
      await copyToClipboard(message);
      setStatus({ tone: "success", text: "Copied. Paste it into LinkedIn and send it yourself." });
    } catch (error) {
      setStatus({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not copy the message."
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleImport(file: File): Promise<void> {
    const contents = await file.text();
    await run(() => restoreBackup(contents), "Profile and templates imported.");
  }

  function handleExport(): void {
    if (!state) {
      return;
    }

    downloadJson("referral-sidekick-backup.json", buildBackup(state));
    setStatus({ tone: "success", text: "Backup downloaded." });
  }

  if (!state) {
    return (
      <main className="popup-shell loading">
        <p>Loading…</p>
      </main>
    );
  }

  if (!state.onboardingCompletedAt) {
    return (
      <main className="popup-shell">
        <Onboarding
          profile={state.profile}
          onSave={async (profile: UserProfile) => {
            await run(() => saveProfile(profile));
            await run(() => completeOnboarding());
          }}
          onSkip={() => run(() => completeOnboarding())}
        />
      </main>
    );
  }

  return (
    <main className="popup-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">Referral Sidekick</p>
          <h1>Write the outreach, send it yourself</h1>
        </div>
      </header>

      <nav className="tab-bar" role="tablist">
        {TABS.map((tab) => (
          <button
            type="button"
            key={tab.id}
            role="tab"
            aria-selected={tab.id === activeTab}
            className={`tab-button ${tab.id === activeTab ? "active" : ""}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {status ? (
        <div className={`status-banner ${status.tone}`} role="status">
          <span>{status.text}</span>
          <button
            type="button"
            className="icon-button"
            onClick={() => setStatus(null)}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      ) : null}

      {activeTab === "compose" ? (
        <ComposeTab
          state={state}
          tabContext={tabContext}
          activeJob={activeJob}
          activeTemplate={activeTemplate}
          recipientName={recipientName}
          onRecipientNameChange={setRecipientName}
          onDetectRecipient={() => void handleDetectRecipient()}
          onCaptureJob={() => void handleCaptureJob()}
          onSelectJob={(jobId) => void run(() => setActiveJob(jobId))}
          onSelectTemplate={(templateId) => void run(() => setActiveTemplate(templateId))}
          onCopy={(message) => void handleCopy(message)}
          onGoToProfile={() => setActiveTab("profile")}
          busy={busy}
        />
      ) : null}

      {activeTab === "templates" ? (
        <TemplatesTab
          state={state}
          onCreate={() =>
            void run(
              () =>
                createTemplate({
                  label: "New template",
                  category: "custom",
                  body: "Hi {{recipientFirstName}},\n\n\n\nBest,\n{{myName}}"
                }),
              "Template created."
            )
          }
          onSave={(templateId, updates: { label: string; category: TemplateCategory; body: string }) =>
            void run(() => updateTemplate(templateId, updates), "Template saved.")
          }
          onDelete={(templateId) => void run(() => deleteTemplate(templateId), "Template deleted.")}
          onDuplicate={(templateId) => void run(() => duplicateTemplate(templateId), "Template duplicated.")}
          onSelect={(templateId) => void run(() => setActiveTemplate(templateId))}
          busy={busy}
        />
      ) : null}

      {activeTab === "jobs" ? (
        <JobsTab
          state={state}
          draft={jobDraft}
          onDraftChange={setJobDraft}
          onCaptureFromPage={() => void handleCaptureJob()}
          onSaveDraft={() => void run(() => saveJobDraft(jobDraft), "Job saved.")}
          onSelect={(jobId) => void run(() => setActiveJob(jobId))}
          onDelete={(jobId) => void run(() => deleteJob(jobId), "Job removed.")}
          onClear={() => void run(() => clearJobs(), "Saved jobs cleared.")}
          busy={busy}
        />
      ) : null}

      {activeTab === "profile" ? (
        <ProfileTab
          profile={state.profile}
          onSave={(profile) => void run(() => saveProfile(profile), "Profile saved.")}
          onExport={handleExport}
          onImport={(file) => void handleImport(file)}
          onReset={() => void run(() => resetEverything(), "Everything reset.")}
          busy={busy}
        />
      ) : null}
    </main>
  );
}
