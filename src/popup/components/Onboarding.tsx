import { useState } from "react";
import type { UserProfile } from "../../shared/types";
import { Field } from "./Field";

interface OnboardingProps {
  profile: UserProfile;
  onSave: (profile: UserProfile) => Promise<void>;
  onSkip: () => Promise<void>;
}

/**
 * Shown once, before the main UI. Only the name is required — everything else
 * can be filled in later from the Profile tab, and templates that reference an
 * empty field flag it in the Compose preview.
 */
export function Onboarding({ profile, onSave, onSkip }: OnboardingProps) {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [busy, setBusy] = useState(false);

  function update(key: keyof UserProfile, value: string): void {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function handleSave(): Promise<void> {
    setBusy(true);

    try {
      await onSave(draft);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="onboarding">
      <header className="onboarding-header">
        <p className="eyebrow">First-time setup</p>
        <h1>Tell your templates who you are</h1>
        <p className="lede">
          These details fill in automatically every time you write a message, so you never
          retype them. Everything stays on this device.
        </p>
      </header>

      <div className="form-grid">
        <Field label="Your full name" hint="Used as {{myName}}">
          <input
            value={draft.fullName}
            onChange={(event) => update("fullName", event.target.value)}
            placeholder="Ada Lovelace"
            autoFocus
          />
        </Field>
        <Field label="Headline" hint="Used as {{myHeadline}}">
          <input
            value={draft.headline}
            onChange={(event) => update("headline", event.target.value)}
            placeholder="a backend engineer"
          />
        </Field>
        <Field label="Years of experience" hint="Used as {{myYearsOfExperience}}">
          <input
            value={draft.yearsOfExperience}
            onChange={(event) => update("yearsOfExperience", event.target.value)}
            placeholder="4+"
          />
        </Field>
        <Field label="Primary skills" hint="Used as {{mySkills}}">
          <input
            value={draft.primarySkills}
            onChange={(event) => update("primarySkills", event.target.value)}
            placeholder="Node.js, React, PostgreSQL"
          />
        </Field>
        <Field label="Resume link" hint="Used as {{myResume}}" wide>
          <input
            value={draft.resumeUrl}
            onChange={(event) => update("resumeUrl", event.target.value)}
            placeholder="https://drive.google.com/..."
          />
        </Field>
      </div>

      <div className="inline-actions">
        <button
          type="button"
          className="primary-button"
          onClick={() => void handleSave()}
          disabled={busy || !draft.fullName.trim()}
        >
          Save and continue
        </button>
        <button type="button" className="ghost-button" onClick={() => void onSkip()} disabled={busy}>
          Skip for now
        </button>
      </div>
    </div>
  );
}
