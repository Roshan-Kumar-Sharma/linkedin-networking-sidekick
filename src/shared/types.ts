/**
 * Storage schema version. Bump this whenever the shape of `ExtensionState`
 * changes in a way that needs a migration in `storage.ts`.
 */
export const SCHEMA_VERSION = 2;

export type TemplateCategory = "referral" | "hr" | "connection-note" | "follow-up" | "custom";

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
