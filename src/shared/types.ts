export type TemplateId = "employee" | "hr";

export interface JobContext {
  id: string;
  companyName: string;
  jobTitle: string;
  jobLink: string;
  capturedAt: string;
}

export interface MessageTemplate {
  id: TemplateId;
  label: string;
  body: string;
  updatedAt: string;
}

export interface ExtensionState {
  jobs: JobContext[];
  activeJobId: string | null;
  templates: Record<TemplateId, MessageTemplate>;
}

export interface JobDraft {
  companyName: string;
  jobTitle: string;
  jobLink: string;
}

export interface TabContext {
  page: "job" | "message" | "other";
  hasComposer: boolean;
  recipientName: string;
  jobDraft: JobDraft | null;
}

export interface FillMessagePayload {
  message: string;
}
