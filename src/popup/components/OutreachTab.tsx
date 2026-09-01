import { useMemo, useState } from "react";
import { OUTREACH_STAGES } from "../../shared/types";
import type { ExtensionState, OutreachRecord, OutreachStage } from "../../shared/types";

interface OutreachTabProps {
  state: ExtensionState;
  onSetStage: (recordId: string, stage: OutreachStage) => void;
  onSaveNotes: (recordId: string, notes: string) => void;
  onDelete: (recordId: string) => void;
  onClear: () => void;
  busy: boolean;
}

const STAGE_LABELS: Record<OutreachStage, string> = {
  invited: "Invited",
  accepted: "Accepted",
  messaged: "Messaged",
  replied: "Replied",
  closed: "Closed"
};

/** What each stage is waiting on, shown when a group is empty. */
const STAGE_HINTS: Record<OutreachStage, string> = {
  invited: "Connection request sent, not accepted yet.",
  accepted: "Accepted your request — these are ready to message.",
  messaged: "You've asked. Waiting on a reply.",
  replied: "They wrote back.",
  closed: "Done with, one way or another."
};

function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

function formatAge(iso: string): string {
  const days = daysSince(iso);

  if (days <= 0) {
    return "today";
  }

  return days === 1 ? "1 day ago" : `${days} days ago`;
}

function OutreachRow({
  record,
  onSetStage,
  onSaveNotes,
  onDelete,
  busy
}: {
  record: OutreachRecord;
  onSetStage: (recordId: string, stage: OutreachStage) => void;
  onSaveNotes: (recordId: string, notes: string) => void;
  onDelete: (recordId: string) => void;
  busy: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [notes, setNotes] = useState(record.notes);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const stale = record.stage === "messaged" && daysSince(record.lastTouchedAt) >= 7;

  return (
    <li className="outreach-row">
      <div className="outreach-summary">
        <button
          type="button"
          className="outreach-toggle"
          onClick={() => setExpanded((current) => !current)}
          aria-expanded={expanded}
        >
          <span className="outreach-name">{record.personName}</span>
          <span className="outreach-meta">
            {record.companyName || "No company"}
            {record.jobTitle ? ` · ${record.jobTitle}` : ""}
          </span>
          <span className={`outreach-age ${stale ? "stale" : ""}`}>
            {formatAge(record.lastTouchedAt)}
            {record.touchCount > 1 ? ` · ${record.touchCount}×` : ""}
          </span>
        </button>
      </div>

      {expanded ? (
        <div className="outreach-detail">
          <div className="stage-picker" role="group" aria-label="Stage">
            {OUTREACH_STAGES.map((stage) => (
              <button
                type="button"
                key={stage}
                className={`stage-button ${stage === record.stage ? "active" : ""}`}
                onClick={() => onSetStage(record.id, stage)}
                disabled={busy}
              >
                {STAGE_LABELS[stage]}
              </button>
            ))}
          </div>

          {record.profileUrl ? (
            <a
              className="outreach-link"
              href={record.profileUrl}
              target="_blank"
              rel="noreferrer noopener"
            >
              Open profile
            </a>
          ) : (
            <p className="fine-print">
              No profile link was captured for this person, so they are matched by name and
              company.
            </p>
          )}

          <label className="field field-wide">
            <span className="field-label">Notes</span>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              onBlur={() => {
                if (notes !== record.notes) {
                  onSaveNotes(record.id, notes);
                }
              }}
              rows={2}
              placeholder="Referred me on the 14th. Follow up after the on-site."
            />
          </label>

          <div className="inline-actions compact">
            {confirmingDelete ? (
              <button
                type="button"
                className="danger-button"
                onClick={() => onDelete(record.id)}
                disabled={busy}
              >
                Confirm remove
              </button>
            ) : (
              <button
                type="button"
                className="ghost-button"
                onClick={() => setConfirmingDelete(true)}
                disabled={busy}
              >
                Remove
              </button>
            )}
          </div>
        </div>
      ) : null}
    </li>
  );
}

export function OutreachTab({
  state,
  onSetStage,
  onSaveNotes,
  onDelete,
  onClear,
  busy
}: OutreachTabProps) {
  const [query, setQuery] = useState("");
  const [confirmingClear, setConfirmingClear] = useState(false);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();

    if (!needle) {
      return state.outreach;
    }

    return state.outreach.filter((record) =>
      `${record.personName} ${record.companyName} ${record.jobTitle}`
        .toLowerCase()
        .includes(needle)
    );
  }, [state.outreach, query]);

  const grouped = useMemo(() => {
    const groups = new Map<OutreachStage, OutreachRecord[]>(
      OUTREACH_STAGES.map((stage) => [stage, [] as OutreachRecord[]])
    );

    for (const record of filtered) {
      groups.get(record.stage)?.push(record);
    }

    return groups;
  }, [filtered]);

  const readyToMessage = grouped.get("accepted")?.length ?? 0;

  if (!state.outreach.length) {
    return (
      <div className="tab-body">
        <section className="panel">
          <div className="panel-heading">
            <h2>Outreach</h2>
          </div>
          <p className="empty-state">
            Nobody logged yet. Every time you copy a message, the person you copied it for is
            recorded here so you can keep track of who accepted and who still needs a reply.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="tab-body">
      {readyToMessage ? (
        <div className="notice success-notice">
          <strong>
            {readyToMessage} {readyToMessage === 1 ? "person has" : "people have"} accepted
          </strong>{" "}
          and {readyToMessage === 1 ? "has" : "have"} not been messaged yet.
        </div>
      ) : null}

      <section className="panel">
        <div className="panel-heading">
          <h2>Outreach ({state.outreach.length})</h2>
          {confirmingClear ? (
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
          )}
        </div>

        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by person, company, or role"
          aria-label="Search outreach"
        />

        <p className="fine-print">
          Stages are yours to set — nothing here watches LinkedIn on your behalf. Open a row
          to move it along, add a note, or remove it.
        </p>
      </section>

      {OUTREACH_STAGES.map((stage) => {
        const records = grouped.get(stage) ?? [];

        if (!records.length) {
          return null;
        }

        return (
          <section className="panel" key={stage}>
            <div className="panel-heading">
              <h2>
                {STAGE_LABELS[stage]} ({records.length})
              </h2>
            </div>
            <p className="fine-print">{STAGE_HINTS[stage]}</p>
            <ul className="outreach-list">
              {records.map((record) => (
                <OutreachRow
                  key={record.id}
                  record={record}
                  onSetStage={onSetStage}
                  onSaveNotes={onSaveNotes}
                  onDelete={onDelete}
                  busy={busy}
                />
              ))}
            </ul>
          </section>
        );
      })}

      {!filtered.length ? (
        <section className="panel">
          <p className="empty-state">Nothing matches “{query}”.</p>
        </section>
      ) : null}
    </div>
  );
}
