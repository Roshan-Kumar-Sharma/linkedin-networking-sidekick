import type { JobContext, UserProfile } from "./types";
import { dedupeWhitespace, trimToEmpty } from "./utils";

export interface TemplateContext {
  profile: UserProfile;
  job: JobContext | null;
  recipientName: string;
}

export interface PlaceholderDoc {
  token: string;
  description: string;
  source: "recipient" | "job" | "profile" | "custom";
}

/**
 * Placeholders the UI advertises. Aliases below resolve to the same values but
 * are intentionally kept out of this list so the reference stays short.
 */
export const PLACEHOLDER_DOCS: PlaceholderDoc[] = [
  { token: "recipientName", description: "Full name of the person you are messaging", source: "recipient" },
  { token: "recipientFirstName", description: "First name only — usually what you want in a greeting", source: "recipient" },
  { token: "companyName", description: "Company from the saved job", source: "job" },
  { token: "jobTitle", description: "Job title from the saved job", source: "job" },
  { token: "jobLink", description: "URL of the saved job post", source: "job" },
  { token: "myName", description: "Your full name", source: "profile" },
  { token: "myHeadline", description: "Your one-line headline, e.g. a backend engineer", source: "profile" },
  { token: "myYearsOfExperience", description: "Your years of experience", source: "profile" },
  { token: "mySkills", description: "Your primary skills", source: "profile" },
  { token: "myEmail", description: "Your email address", source: "profile" },
  { token: "myPhone", description: "Your phone number", source: "profile" },
  { token: "myLinkedIn", description: "Your LinkedIn profile URL", source: "profile" },
  { token: "myResume", description: "Your resume link", source: "profile" },
  { token: "myPortfolio", description: "Your portfolio or website link", source: "profile" },
  { token: "myGithub", description: "Your GitHub link", source: "profile" },
  { token: "myIntroVideo", description: "Your introduction video link", source: "profile" }
];

/**
 * Older builds (and plenty of templates copied off the internet) use different
 * spellings for the same value. Every alias here resolves to a canonical token
 * so existing templates keep rendering after an upgrade.
 */
const ALIASES: Record<string, string> = {
  name: "recipientName",
  recipient: "recipientName",
  recipient_name: "recipientName",
  firstName: "recipientFirstName",
  first_name: "recipientFirstName",
  recipient_first_name: "recipientFirstName",
  company: "companyName",
  company_name: "companyName",
  companyname: "companyName",
  job_position: "jobTitle",
  jobPosition: "jobTitle",
  job_title: "jobTitle",
  jobRole: "jobTitle",
  job_role: "jobTitle",
  role: "jobTitle",
  position: "jobTitle",
  job_link: "jobLink",
  jobUrl: "jobLink",
  job_url: "jobLink",
  my_name: "myName",
  myFullName: "myName",
  fullName: "myName",
  sender: "myName",
  senderName: "myName",
  my_headline: "myHeadline",
  headline: "myHeadline",
  experience: "myYearsOfExperience",
  yearsOfExperience: "myYearsOfExperience",
  years_of_experience: "myYearsOfExperience",
  skills: "mySkills",
  my_skills: "mySkills",
  email: "myEmail",
  my_email: "myEmail",
  phone: "myPhone",
  my_phone: "myPhone",
  linkedin: "myLinkedIn",
  linkedIn: "myLinkedIn",
  my_linkedin: "myLinkedIn",
  resume: "myResume",
  resumeLink: "myResume",
  resume_link: "myResume",
  my_resume: "myResume",
  portfolio: "myPortfolio",
  portfolio_link: "myPortfolio",
  github: "myGithub",
  github_link: "myGithub",
  introVideo: "myIntroVideo",
  intro_video: "myIntroVideo",
  video_link: "myIntroVideo"
};

function firstNameOf(fullName: string): string {
  const normalized = dedupeWhitespace(fullName);

  if (!normalized) {
    return "";
  }

  const [first] = normalized.split(" ");
  return first ?? normalized;
}

export function buildTemplateVariables(context: TemplateContext): Record<string, string> {
  const { profile, job } = context;
  const recipientName = dedupeWhitespace(context.recipientName);

  const variables: Record<string, string> = {
    recipientName,
    recipientFirstName: firstNameOf(recipientName),
    companyName: trimToEmpty(job?.companyName),
    jobTitle: trimToEmpty(job?.jobTitle),
    jobLink: trimToEmpty(job?.jobLink),
    myName: trimToEmpty(profile.fullName),
    myHeadline: trimToEmpty(profile.headline),
    myYearsOfExperience: trimToEmpty(profile.yearsOfExperience),
    mySkills: trimToEmpty(profile.primarySkills),
    myEmail: trimToEmpty(profile.email),
    myPhone: trimToEmpty(profile.phone),
    myLinkedIn: trimToEmpty(profile.linkedInUrl),
    myResume: trimToEmpty(profile.resumeUrl),
    myPortfolio: trimToEmpty(profile.portfolioUrl),
    myGithub: trimToEmpty(profile.githubUrl),
    myIntroVideo: trimToEmpty(profile.introVideoUrl)
  };

  for (const field of profile.customFields) {
    const key = trimToEmpty(field.key);

    if (key && !(key in variables)) {
      variables[key] = trimToEmpty(field.value);
    }
  }

  return variables;
}

const PLACEHOLDER_PATTERN = /\{\{\s*([\w]+)\s*\}\}/g;

function resolveToken(token: string, variables: Record<string, string>): string | undefined {
  if (token in variables) {
    return variables[token];
  }

  const canonical = ALIASES[token];

  if (canonical && canonical in variables) {
    return variables[canonical];
  }

  return undefined;
}

/**
 * Substitutes every known placeholder. Unknown tokens are deliberately left
 * verbatim so a typo is visible in the preview instead of silently vanishing.
 */
export function renderTemplate(templateBody: string, variables: Record<string, string>): string {
  return templateBody.replace(PLACEHOLDER_PATTERN, (match, token: string) => {
    const value = resolveToken(token, variables);
    return value === undefined ? match : value;
  });
}

export interface TemplateIssues {
  /** Known placeholders whose value is currently blank. */
  empty: string[];
  /** Placeholders that match no variable, alias, or custom field. */
  unknown: string[];
}

export function inspectTemplate(
  templateBody: string,
  variables: Record<string, string>
): TemplateIssues {
  const empty = new Set<string>();
  const unknown = new Set<string>();

  for (const match of templateBody.matchAll(PLACEHOLDER_PATTERN)) {
    const token = match[1] ?? "";
    const value = resolveToken(token, variables);

    if (value === undefined) {
      unknown.add(token);
    } else if (!value) {
      empty.add(token);
    }
  }

  return {
    empty: [...empty],
    unknown: [...unknown]
  };
}
