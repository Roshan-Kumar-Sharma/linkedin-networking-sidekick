import type { MessageTemplate, TemplateId } from "./types";

export const STORAGE_KEY = "linkedinMessageHelperState";
export const MAX_RECENT_JOBS = 20;

const now = () => new Date().toISOString();

export function getDefaultTemplates(): Record<TemplateId, MessageTemplate> {
  return {
    employee: {
      id: "employee",
      label: "Employee referral",
      body:
        "Hi {{recipientName}},\n\nI recently applied for the {{jobTitle}} role at {{companyName}}.\nJob link: {{jobLink}}\n\nI came across your profile and wanted to reach out. If you feel my background could be a fit, I would really appreciate a referral.\n\nThank you for your time.",
      updatedAt: now()
    },
    hr: {
      id: "hr",
      label: "HR interview / resume review",
      body:
        "Hi {{recipientName}},\n\nI recently applied for the {{jobTitle}} role at {{companyName}}.\nJob link: {{jobLink}}\n\nI’m very interested in this opportunity and would be grateful if you could take a quick look at my profile or resume for this role.\n\nThank you for your time.",
      updatedAt: now()
    }
  };
}
