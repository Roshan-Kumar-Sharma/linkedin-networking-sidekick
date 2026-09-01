/**
 * Storage schema version. Bump this whenever the shape of `ExtensionState`
 * changes in a way that needs a migration in `storage.ts`.
 */
export const SCHEMA_VERSION = 4;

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
  /** Last time this person was seen in the user's pending sent invitations. */
  invitePendingSeenAt: string | null;
  /** True when the stage was advanced by a network snapshot rather than by hand. */
  acceptedAutomatically: boolean;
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
  settings: Settings;
  networkSync: NetworkSyncState;
  onboardingCompletedAt: string | null;
}

/** Which LinkedIn network page a snapshot came from. */
export type NetworkSnapshotKind = "connections" | "sent-invitations";

/** One person read off a network page. */
export interface NetworkPerson {
  name: string;
  profileUrl: string;
}

export interface NetworkSnapshot {
  kind: NetworkSnapshotKind;
  people: NetworkPerson[];
  capturedAt: string;
}

export interface NetworkSyncResult {
  at: string;
  kind: NetworkSnapshotKind;
  /** How many people the page showed. */
  seen: number;
  /** How many of them matched somebody in the outreach log. */
  matched: number;
  /** Names moved from `invited` to `accepted` by this snapshot. */
  newlyAccepted: string[];
}

export interface NetworkSyncState {
  lastConnectionsSyncAt: string | null;
  lastInvitationsSyncAt: string | null;
  lastResult: NetworkSyncResult | null;
}

export interface Settings {
  /**
   * Whether visiting a LinkedIn network page may update the outreach log.
   * Observation only — nothing is ever opened or requested on the user's behalf.
   */
  detectAcceptances: boolean;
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
