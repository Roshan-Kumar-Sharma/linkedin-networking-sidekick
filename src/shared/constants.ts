import type { MessageTemplate, UserProfile } from "./types";

export const STORAGE_KEY = "referralSidekickState";
/** Storage key used by 0.1.x builds. Read once during migration, then removed. */
export const LEGACY_STORAGE_KEY = "linkedinMessageHelperState";

export const MAX_RECENT_JOBS = 50;
export const MAX_TEMPLATES = 50;
export const MAX_OUTREACH_RECORDS = 500;
/** LinkedIn truncates the note attached to a connection request at 300 chars. */
export const CONNECTION_NOTE_LIMIT = 300;

export function createEmptyProfile(): UserProfile {
  return {
    fullName: "",
    headline: "",
    yearsOfExperience: "",
    primarySkills: "",
    email: "",
    phone: "",
    linkedInUrl: "",
    resumeUrl: "",
    portfolioUrl: "",
    githubUrl: "",
    introVideoUrl: "",
    customFields: []
  };
}

interface StarterTemplate {
  id: string;
  label: string;
  category: MessageTemplate["category"];
  body: string;
}

/**
 * Shipped starter templates. These are written against profile placeholders so
 * that a fresh install produces a usable message as soon as the user fills in
 * the Profile tab — no personal data is hard-coded here.
 */
export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: "starter-connection-note",
    label: "Connection request note",
    category: "connection-note",
    body:
      "Hi {{recipientFirstName}}, I just applied for the {{jobTitle}} role at {{companyName}} and would love to connect with someone on the team. I'm {{myHeadline}} with {{myYearsOfExperience}} years of experience. Thanks for considering! — {{myName}}"
  },
  {
    id: "starter-referral",
    label: "Referral request (employee)",
    category: "referral",
    body:
      "Hi {{recipientFirstName}},\n\nThanks for connecting! I recently applied for the {{jobTitle}} role at {{companyName}} and I'm reaching out to ask whether you'd be open to referring me.\n\nA bit about me: I'm {{myHeadline}} with {{myYearsOfExperience}} years of experience across {{mySkills}}, which lines up closely with what the role is asking for.\n\nJob link: {{jobLink}}\nResume: {{myResume}}\n\nCompletely understand if you'd rather not — either way, thanks for reading.\n\nBest,\n{{myName}}\n{{myLinkedIn}}"
  },
  {
    id: "starter-hr",
    label: "Recruiter / HR outreach",
    category: "hr",
    body:
      "Hi {{recipientFirstName}},\n\nI recently applied for the {{jobTitle}} role at {{companyName}} and wanted to flag my application in case it's useful.\n\nI'm {{myHeadline}} with {{myYearsOfExperience}} years of experience in {{mySkills}}. I'd welcome the chance to talk through how that maps to what the team needs.\n\nJob link: {{jobLink}}\nResume: {{myResume}}\n\nHappy to share anything else that would help.\n\nBest,\n{{myName}}\n{{myEmail}}"
  },
  {
    id: "starter-follow-up",
    label: "Follow-up (no reply yet)",
    category: "follow-up",
    body:
      "Hi {{recipientFirstName}},\n\nJust floating this back up in case it got buried — I applied for the {{jobTitle}} role at {{companyName}} and would still really value your perspective on it.\n\nNo pressure at all if now isn't a good time.\n\nThanks,\n{{myName}}"
  }
];

export const CATEGORY_LABELS: Record<MessageTemplate["category"], string> = {
  referral: "Referral",
  hr: "Recruiter / HR",
  "connection-note": "Connection note",
  "follow-up": "Follow-up",
  custom: "Custom"
};
