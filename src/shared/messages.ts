import type { FillMessagePayload, JobDraft, TabContext } from "./types";

export type ExtensionMessage =
  | { type: "PING_CONTEXT" }
  | { type: "GET_JOB_DRAFT" }
  | { type: "GET_RECIPIENT_NAME" }
  | { type: "FILL_MESSAGE"; payload: FillMessagePayload };

export interface ContextResponse {
  ok: boolean;
  context: TabContext;
}

export interface JobDraftResponse {
  ok: boolean;
  jobDraft: JobDraft | null;
}

export interface RecipientResponse {
  ok: boolean;
  recipientName: string;
}

export interface FillMessageResponse {
  ok: boolean;
  error?: string;
}
