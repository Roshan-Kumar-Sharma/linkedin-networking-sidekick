import { useEffect, useState } from "react";
import type { ExtensionState, JobDraft } from "../../shared/types";
import { Field } from "./Field";

interface JobsTabProps {
  state: ExtensionState;
  draft: JobDraft;
  onDraftChange: (draft: JobDraft) => void;
  onCaptureFromPage: () => void;
  onSaveDraft: () => void;
  onSelect: (jobId: string) => void;
  onDelete: (jobId: string) => void;
  onClear: () => void;
  busy: boolean;
}

export function JobsTab({
  state,
  draft,
  onDraftChange,
  onCaptureFromPage,
  onSaveDraft,
  onSelect,
  onDelete,
  onClear,
  busy
}: JobsTabProps) {
  const [confirmingClear, setConfirmingClear] = useState(false);

  useEffect(() => {
    setConfirmingClear(false);
  }, [state.jobs.length]);

  return (
    <div className="tab-body">
      <section className="panel">
        <div className="panel-heading">
          <h2>Add a job</h2>
          <button
            type="button"
            className="ghost-button"
            onClick={onCaptureFromPage}
            disabled={busy}
          >
            Read from page
          </button>
        </div>

        <div className="form-grid">
          <Field label="Company">
            <input
              value={draft.companyName}
              onChange={(event) => onDraftChange({ ...draft, companyName: event.target.value })}
              placeholder="Acme Corp"
            />
          </Field>
          <Field label="Job title">
            <input
              value={draft.jobTitle}
              onChange={(event) => onDraftChange({ ...draft, jobTitle: event.target.value })}
              placeholder="Backend Engineer"
            />
          </Field>
          <Field label="Job link" wide>
            <input
              value={draft.jobLink}
              onChange={(event) => onDraftChange({ ...draft, jobLink: event.target.value })}
              placeholder="https://www.linkedin.com/jobs/view/..."
            />
          </Field>
        </div>

        <div className="inline-actions">
          <button type="button" className="primary-button" onClick={onSaveDraft} disabled={busy}>
            Save job
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <h2>Saved jobs ({state.jobs.length})</h2>
          {state.jobs.length ? (
            confirmingClear ? (
              <button type="button" className="danger-button" onClick={onClear} disabled={busy}>
                Confirm clear
              </button>
            ) : (
              <button
                type="button"
                className="ghost-button"
                onClick={() => setConfirmingClear(true)}
                disabled={busy}
              >
                Clear all
              </button>
            )
          ) : null}
        </div>

        {state.jobs.length ? (
          <ul className="job-list">
            {state.jobs.map((job) => (
              <li key={job.id} className={job.id === state.activeJobId ? "job-row selected" : "job-row"}>
                <button type="button" className="job-select" onClick={() => onSelect(job.id)}>
                  <span className="job-title">{job.jobTitle}</span>
                  <span className="job-company">{job.companyName}</span>
                  <span className="job-date">{new Date(job.capturedAt).toLocaleDateString()}</span>
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => onDelete(job.id)}
                  aria-label={`Remove ${job.jobTitle}`}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">
            Nothing saved yet. Open a LinkedIn job post and press “Read from page”.
          </p>
        )}
      </section>
    </div>
  );
}
