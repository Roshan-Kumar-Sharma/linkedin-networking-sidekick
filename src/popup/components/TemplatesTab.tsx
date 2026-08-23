import { useEffect, useMemo, useState } from "react";
import { CATEGORY_LABELS, CONNECTION_NOTE_LIMIT } from "../../shared/constants";
import { PLACEHOLDER_DOCS } from "../../shared/template";
import type { ExtensionState, MessageTemplate, TemplateCategory } from "../../shared/types";
import { Field } from "./Field";

interface TemplatesTabProps {
  state: ExtensionState;
  onCreate: () => void;
  onSave: (templateId: string, updates: { label: string; category: TemplateCategory; body: string }) => void;
  onDelete: (templateId: string) => void;
  onDuplicate: (templateId: string) => void;
  onSelect: (templateId: string) => void;
  busy: boolean;
}

const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS) as [TemplateCategory, string][];

export function TemplatesTab({
  state,
  onCreate,
  onSave,
  onDelete,
  onDuplicate,
  onSelect,
  busy
}: TemplatesTabProps) {
  const selected: MessageTemplate | null = useMemo(
    () =>
      state.templates.find((template) => template.id === state.activeTemplateId) ??
      state.templates[0] ??
      null,
    [state.templates, state.activeTemplateId]
  );

  const [draft, setDraft] = useState({ label: "", category: "custom" as TemplateCategory, body: "" });
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Reload the editor whenever a different template is selected, or the stored
  // copy of the current one changes underneath us (import, reset, duplicate).
  useEffect(() => {
    if (!selected) {
      return;
    }

    setDraft({ label: selected.label, category: selected.category, body: selected.body });
    setConfirmingDelete(false);
  }, [selected?.id, selected?.updatedAt]);

  const dirty = Boolean(
    selected &&
      (draft.label !== selected.label ||
        draft.category !== selected.category ||
        draft.body !== selected.body)
  );

  const overNoteLimit =
    draft.category === "connection-note" && draft.body.length > CONNECTION_NOTE_LIMIT;

  return (
    <div className="tab-body">
      <section className="panel">
        <div className="panel-heading">
          <h2>Your templates</h2>
          <button type="button" className="ghost-button" onClick={onCreate} disabled={busy}>
            New template
          </button>
        </div>

        <div className="template-list">
          {state.templates.map((template) => (
            <button
              type="button"
              key={template.id}
              className={`template-chip ${template.id === selected?.id ? "selected" : ""}`}
              onClick={() => onSelect(template.id)}
            >
              <span className="template-chip-label">{template.label}</span>
              <span className="template-chip-category">{CATEGORY_LABELS[template.category]}</span>
            </button>
          ))}
        </div>
      </section>

      {selected ? (
        <section className="panel">
          <div className="panel-heading">
            <h2>Edit</h2>
            <div className="inline-actions compact">
              <button
                type="button"
                className="ghost-button"
                onClick={() => onDuplicate(selected.id)}
                disabled={busy}
              >
                Duplicate
              </button>
              {confirmingDelete ? (
                <button
                  type="button"
                  className="danger-button"
                  onClick={() => onDelete(selected.id)}
                  disabled={busy}
                >
                  Confirm delete
                </button>
              ) : (
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => setConfirmingDelete(true)}
                  disabled={busy || state.templates.length < 2}
                >
                  Delete
                </button>
              )}
            </div>
          </div>

          <div className="form-grid">
            <Field label="Name">
              <input
                value={draft.label}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, label: event.target.value }))
                }
                placeholder="Referral request"
              />
            </Field>
            <Field label="Type" hint="Connection notes get a 300 character warning">
              <select
                value={draft.category}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    category: event.target.value as TemplateCategory
                  }))
                }
              >
                {CATEGORY_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Message body" wide>
            <textarea
              value={draft.body}
              onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))}
              rows={12}
              spellCheck
            />
          </Field>

          <div className="compose-footer">
            <span className={`char-count ${overNoteLimit ? "over" : ""}`}>
              {draft.body.length} characters
              {draft.category === "connection-note" ? ` / ${CONNECTION_NOTE_LIMIT}` : ""}
            </span>
            <button
              type="button"
              className="primary-button"
              onClick={() => onSave(selected.id, draft)}
              disabled={busy || !dirty}
            >
              {dirty ? "Save changes" : "Saved"}
            </button>
          </div>
        </section>
      ) : null}

      <section className="panel">
        <div className="panel-heading">
          <h2>Placeholders</h2>
        </div>
        <p className="fine-print">
          Type these anywhere in a template. They are replaced when you copy the message.
        </p>
        <dl className="placeholder-list">
          {PLACEHOLDER_DOCS.map((placeholder) => (
            <div key={placeholder.token} className="placeholder-row">
              <dt>
                <code>{`{{${placeholder.token}}}`}</code>
              </dt>
              <dd>{placeholder.description}</dd>
            </div>
          ))}
          {state.profile.customFields.map((field) => (
            <div key={field.id} className="placeholder-row">
              <dt>
                <code>{`{{${field.key}}}`}</code>
              </dt>
              <dd>Your custom field</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
