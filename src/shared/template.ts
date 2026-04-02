import type { JobContext } from "./types";

export interface TemplateVariables {
  recipientName: string;
  companyName: string;
  jobTitle: string;
  jobRole: string;
  jobLink: string;
}

export function buildTemplateVariables(job: JobContext, recipientName: string): TemplateVariables {
  return {
    recipientName: recipientName.trim(),
    companyName: job.companyName,
    jobTitle: job.jobTitle,
    jobRole: job.jobTitle,
    jobLink: job.jobLink
  };
}

export function renderTemplate(templateBody: string, variables: TemplateVariables): string {
  return templateBody.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, token: keyof TemplateVariables) => {
    if (!(token in variables)) {
      return match;
    }

    return variables[token] ?? "";
  });
}
