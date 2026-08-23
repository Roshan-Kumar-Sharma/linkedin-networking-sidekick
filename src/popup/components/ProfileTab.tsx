import { useEffect, useState } from "react";
import type { CustomField, UserProfile } from "../../shared/types";
import { createId } from "../../shared/utils";
import { Field } from "./Field";

interface ProfileTabProps {
  profile: UserProfile;
  onSave: (profile: UserProfile) => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onReset: () => void;
  busy: boolean;
}

const TEXT_FIELDS: { key: keyof UserProfile; label: string; token: string; placeholder: string }[] = [
  { key: "fullName", label: "Full name", token: "myName", placeholder: "Ada Lovelace" },
  { key: "headline", label: "Headline", token: "myHeadline", placeholder: "a backend engineer" },
  { key: "yearsOfExperience", label: "Years of experience", token: "myYearsOfExperience", placeholder: "4+" },
  { key: "primarySkills", label: "Primary skills", token: "mySkills", placeholder: "Node.js, React, PostgreSQL" },
  { key: "email", label: "Email", token: "myEmail", placeholder: "you@example.com" },
  { key: "phone", label: "Phone", token: "myPhone", placeholder: "+1 555 0100" },
  { key: "linkedInUrl", label: "LinkedIn URL", token: "myLinkedIn", placeholder: "https://www.linkedin.com/in/..." },
  { key: "resumeUrl", label: "Resume link", token: "myResume", placeholder: "https://..." },
  { key: "portfolioUrl", label: "Portfolio", token: "myPortfolio", placeholder: "https://..." },
  { key: "githubUrl", label: "GitHub", token: "myGithub", placeholder: "https://github.com/..." },
  { key: "introVideoUrl", label: "Intro video", token: "myIntroVideo", placeholder: "https://..." }
];

export function ProfileTab({ profile, onSave, onExport, onImport, onReset, busy }: ProfileTabProps) {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [confirmingReset, setConfirmingReset] = useState(false);

  useEffect(() => {
    setDraft(profile);
    setConfirmingReset(false);
  }, [profile]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(profile);

  function updateField(key: keyof UserProfile, value: string): void {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function updateCustomField(id: string, updates: Partial<CustomField>): void {
    setDraft((current) => ({
      ...current,
      customFields: current.customFields.map((field) =>
        field.id === id ? { ...field, ...updates } : field
      )
    }));
  }

  function addCustomField(): void {
    setDraft((current) => ({
      ...current,
      customFields: [...current.customFields, { id: createId("field"), key: "", value: "" }]
    }));
  }

  function removeCustomField(id: string): void {
    setDraft((current) => ({
      ...current,
      customFields: current.customFields.filter((field) => field.id !== id)
    }));
  }

  return (
    <div className="tab-body">
      <section className="panel">
        <div className="panel-heading">
          <h2>About you</h2>
          <button
            type="button"
            className="primary-button"
            onClick={() => onSave(draft)}
            disabled={busy || !dirty}
          >
            {dirty ? "Save profile" : "Saved"}
          </button>
        </div>

        <p className="fine-print">
          Every field below is available to your templates. Leave the ones you don't use blank.
        </p>

        <div className="form-grid">
          {TEXT_FIELDS.map((field) => (
            <Field key={field.key} label={field.label} hint={`{{${field.token}}}`}>
              <input
                value={draft[field.key] as string}
                onChange={(event) => updateField(field.key, event.target.value)}
                placeholder={field.placeholder}
              />
            </Field>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <h2>Custom fields</h2>
          <button type="button" className="ghost-button" onClick={addCustomField} disabled={busy}>
            Add field
          </button>
        </div>

        <p className="fine-print">
          Anything else your templates need — a notice period, a portfolio password, a calendar
          link. The name becomes the placeholder, so <code>{"noticePeriod"}</code> is used as{" "}
          <code>{"{{noticePeriod}}"}</code>. Letters, numbers, and underscores only.
        </p>

        {draft.customFields.length ? (
          draft.customFields.map((field) => (
            <div key={field.id} className="custom-field-row">
              <input
                className="custom-field-key"
                value={field.key}
                onChange={(event) =>
                  updateCustomField(field.id, { key: event.target.value.replace(/[^\w]/g, "") })
                }
                placeholder="noticePeriod"
                aria-label="Placeholder name"
              />
              <input
                value={field.value}
                onChange={(event) => updateCustomField(field.id, { value: event.target.value })}
                placeholder="30 days"
                aria-label="Value"
              />
              <button
                type="button"
                className="icon-button"
                onClick={() => removeCustomField(field.id)}
                aria-label={`Remove ${field.key || "field"}`}
              >
                ×
              </button>
            </div>
          ))
        ) : (
          <p className="empty-state">No custom fields yet.</p>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <h2>Backup</h2>
        </div>

        <p className="fine-print">
          Your profile and templates live only on this device. Export a copy before switching
          machines or reinstalling.
        </p>

        <div className="inline-actions">
          <button type="button" className="ghost-button" onClick={onExport} disabled={busy}>
            Export JSON
          </button>
          <label className="ghost-button file-button">
            Import JSON
            <input
              type="file"
              accept="application/json,.json"
              onChange={(event) => {
                const file = event.target.files?.[0];

                if (file) {
                  onImport(file);
                }

                event.target.value = "";
              }}
            />
          </label>
          {confirmingReset ? (
            <button type="button" className="danger-button" onClick={onReset} disabled={busy}>
              Confirm reset
            </button>
          ) : (
            <button
              type="button"
              className="ghost-button"
              onClick={() => setConfirmingReset(true)}
              disabled={busy}
            >
              Reset everything
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
