import { useMemo } from "react";
import { CATEGORY_LABELS, CONNECTION_NOTE_LIMIT } from "../../shared/constants";
import { findOutreachMatch } from "../../shared/storage";
import { buildTemplateVariables, inspectTemplate, renderTemplate } from "../../shared/template";
import type { ExtensionState, JobContext, MessageTemplate, TabContext } from "../../shared/types";
import { Field } from "./Field";

interface ComposeTabProps {
  state: ExtensionState;
  tabContext: TabContext;
  activeJob: JobContext | null;
  activeTemplate: MessageTemplate | null;
  recipientName: string;
  recipientProfileUrl: string;
  onRecipientNameChange: (value: string) => void;
  onGoToOutreach: () => void;
  onDetectRecipient: () => void;
  onCaptureJob: () => void;
  onSelectJob: (jobId: string) => void;
  onSelectTemplate: (templateId: string) => void;
  onCopy: (message: string) => void;
  onGoToProfile: () => void;
  busy: boolean;
}

function jobLabel(job: JobContext): string {
  return `${job.jobTitle} — ${job.companyName}`;
}

function describeAge(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);

  if (days <= 0) {
    return "today";
  }

  return days === 1 ? "yesterday" : `${days} days ago`;
}

export function ComposeTab({
  state,
  tabContext,
  activeJob,
  activeTemplate,
  recipientName,
  recipientProfileUrl,
  onRecipientNameChange,
  onGoToOutreach,
  onDetectRecipient,
  onCaptureJob,
  onSelectJob,
  onSelectTemplate,
  onCopy,
  onGoToProfile,
  busy
}: ComposeTabProps) {
  const variables = useMemo(
    () => buildTemplateVariables({ profile: state.profile, job: activeJob, recipientName }),
    [state.profile, activeJob, recipientName]
  );

  const message = useMemo(
    () => (activeTemplate ? renderTemplate(activeTemplate.body, variables) : ""),
    [activeTemplate, variables]
  );

  const issues = useMemo(
    () => (activeTemplate ? inspectTemplate(activeTemplate.body, variables) : { empty: [], unknown: [] }),
    [activeTemplate, variables]
  );

  // Surfaces "you already did this" before a duplicate message goes out.
  const existingOutreach = useMemo(
    () =>
      recipientName.trim()
        ? findOutreachMatch(
            state.outreach,
            recipientProfileUrl,
            recipientName,
            activeJob?.companyName ?? ""
          )
        : null,
    [state.outreach, recipientProfileUrl, recipientName, activeJob?.companyName]
  );

  const isConnectionNote = activeTemplate?.category === "connection-note";
  const overNoteLimit = isConnectionNote && message.length > CONNECTION_NOTE_LIMIT;
  const canCopy = Boolean(activeTemplate && message.trim());

  const pageHint =
    tabContext.page === "job"
      ? "You're on a job page — capture it below."
      : tabContext.page === "profile"
        ? "You're on a member profile — detect their name below."
        : tabContext.page === "message"
          ? "You're in a LinkedIn conversation."
          : "Open a LinkedIn job, profile, or conversation to auto-fill these fields.";

  return (
    <div className="tab-body">
      <p className="page-hint">{pageHint}</p>

      <section className="panel">
        <div className="panel-heading">
          <h2>Recipient</h2>
          <button
            type="button"
            className="ghost-button"
            onClick={onDetectRecipient}
            disabled={busy}
          >
            Detect from page
          </button>
        </div>
        <Field label="Name" hint="Fills {{recipientName}} and {{recipientFirstName}}" wide>
          <input
            value={recipientName}
            onChange={(event) => onRecipientNameChange(event.target.value)}
            placeholder="Who are you messaging?"
          />
        </Field>

        {existingOutreach ? (
          <div className="notice warning">
            You already contacted {existingOutreach.personName}{" "}
            {describeAge(existingOutreach.lastTouchedAt)}
            {existingOutreach.touchCount > 1 ? ` (${existingOutreach.touchCount} times)` : ""}.
            <button type="button" className="link-button" onClick={onGoToOutreach}>
              See the log
            </button>
          </div>
        ) : null}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <h2>Job</h2>
          <button type="button" className="ghost-button" onClick={onCaptureJob} disabled={busy}>
            Capture this page
          </button>
        </div>

        {state.jobs.length ? (
          <Field label="Active job" wide>
            <select
              value={activeJob?.id ?? ""}
              onChange={(event) => onSelectJob(event.target.value)}
            >
              {state.jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {jobLabel(job)}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <p className="empty-state">
            No jobs saved yet. Open a LinkedIn job post and press “Capture this page”.
          </p>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <h2>Message</h2>
          {activeTemplate ? (
            <span className="pill">{CATEGORY_LABELS[activeTemplate.category]}</span>
          ) : null}
        </div>

        <Field label="Template" wide>
          <select
            value={activeTemplate?.id ?? ""}
            onChange={(event) => onSelectTemplate(event.target.value)}
          >
            {state.templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.label}
              </option>
            ))}
          </select>
        </Field>

        {issues.empty.length ? (
          <div className="notice warning">
            <strong>Blank placeholders:</strong> {issues.empty.map((token) => `{{${token}}}`).join(" ")}
            <button type="button" className="link-button" onClick={onGoToProfile}>
              Fill them in Profile
            </button>
          </div>
        ) : null}

        {issues.unknown.length ? (
          <div className="notice error">
            <strong>Unknown placeholders:</strong>{" "}
            {issues.unknown.map((token) => `{{${token}}}`).join(" ")} — these will be sent as-is.
            Add them as custom fields in Profile, or fix the spelling.
          </div>
        ) : null}

        <Field label="Preview" wide>
          <textarea className="preview-box" value={message} readOnly rows={10} />
        </Field>

        <div className="compose-footer">
          <span className={`char-count ${overNoteLimit ? "over" : ""}`}>
            {message.length} characters
            {isConnectionNote ? ` / ${CONNECTION_NOTE_LIMIT} note limit` : ""}
          </span>
          <button
            type="button"
            className="primary-button"
            onClick={() => onCopy(message)}
            disabled={busy || !canCopy}
          >
            Copy message
          </button>
        </div>

        {overNoteLimit ? (
          <p className="notice error">
            LinkedIn cuts connection request notes off at {CONNECTION_NOTE_LIMIT} characters. Shorten
            this template before sending.
          </p>
        ) : null}

        <p className="fine-print">
          Nothing is sent automatically. Paste the message into LinkedIn and press send yourself.
        </p>
      </section>
    </div>
  );
}
