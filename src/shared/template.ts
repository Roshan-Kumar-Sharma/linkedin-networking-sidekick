import type { JobContext } from "./types";

export interface TemplateVariables {
  recipientName: string;
  name: string;
  companyName: string;
  company_name: string;
  jobTitle: string;
  jobRole: string;
  job_position: string;
  jobLink: string;
  job_link: string;
}

export function buildTemplateVariables(job: JobContext, recipientName: string): TemplateVariables {
  const normalizedRecipientName = recipientName.trim();

  return {
    recipientName: normalizedRecipientName,
    name: normalizedRecipientName,
    companyName: job.companyName,
    company_name: job.companyName,
    jobTitle: job.jobTitle,
    jobRole: job.jobTitle,
    job_position: job.jobTitle,
    jobLink: job.jobLink,
    job_link: job.jobLink
  };
}

export function renderTemplate(templateBody: string, variables: TemplateVariables): string {
  return templateBody.replace(/\{\{\s*([\w]+)\s*\}\}/g, (match, token: string) => {
    if (!(token in variables)) {
      return match;
    }

    return variables[token as keyof TemplateVariables] ?? "";
  });
}
