/**
 * Storage schema version. Bump this whenever the shape of `ExtensionState`
 * changes in a way that needs a migration in `storage.ts`.
 */
export const SCHEMA_VERSION = 3;

export type TemplateCategory = "referral" | "hr" | "connection-note" | "follow-up" | "custom";

/**
 * Where a conversation with one person has got to. The order of this array is
 * the order of the funnel — `stageRank` in storage.ts depends on it, and stages
 * only ever move forward automatically.
 */
export const OUTREACH_STAGES = ["invited", "accepted", "messaged", "replied", "closed"] as const;

export type OutreachStage = (typeof OUTREACH_STAGES)[number];

/**
 * One person you reached out to about one job. Written automatically when a
 * message is copied, then moved along the funnel by hand.
 */
export interface OutreachRecord {
  id: string;
  personName: string;
  /** Canonical profile URL, the identity key. Empty when it could not be read. */
  profileUrl: string;
  companyName: string;
  jobId: string | null;
  jobTitle: string;
  templateId: string | null;
  stage: OutreachStage;
  invitedAt: string | null;
  messagedAt: string | null;
  /** Set by hand — nothing detects acceptances or replies yet. */
  acceptedAt: string | null;
  repliedAt: string | null;
  lastTouchedAt: string;
  /** How many times a message has been copied for this person. */
  touchCount: number;
  notes: string;
}

export interface JobContext {
  id: string;
  companyName: string;
  jobTitle: string;
  jobLink: string;
  capturedAt: string;
}

export interface MessageTemplate {
  id: string;
  label: string;
  category: TemplateCategory;
  body: string;
  createdAt: string;
  updatedAt: string;
}

/** A user-defined placeholder, usable in templates as {{key}}. */
export interface CustomField {
  id: string;
  key: string;
  value: string;
}

/**
 * Everything about the user that a template can interpolate. None of this is
 * scraped from LinkedIn; the user fills it in once during onboarding.
 */
export interface UserProfile {
  fullName: string;
  headline: string;
  yearsOfExperience: string;
  primarySkills: string;
  email: string;
  phone: string;
  linkedInUrl: string;
  resumeUrl: string;
  portfolioUrl: string;
  githubUrl: string;
  introVideoUrl: string;
  customFields: CustomField[];
}

export interface ExtensionState {
  schemaVersion: number;
  profile: UserProfile;
  jobs: JobContext[];
  activeJobId: string | null;
  templates: MessageTemplate[];
  activeTemplateId: string | null;
  outreach: OutreachRecord[];
  onboardingCompletedAt: string | null;
}

export interface JobDraft {
  companyName: string;
  jobTitle: string;
  jobLink: string;
}

export interface TabContext {
  page: "job" | "message" | "profile" | "other";
  hasComposer: boolean;
  recipientName: string;
  recipientProfileUrl: string;
  jobDraft: JobDraft | null;
}

/** Shape of the JSON produced by "Export" and accepted by "Import". */
export interface BackupPayload {
  kind: "referral-sidekick-backup";
  schemaVersion: number;
  exportedAt: string;
  profile: UserProfile;
  templates: MessageTemplate[];
}
