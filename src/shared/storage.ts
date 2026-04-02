import {
  getDefaultTemplates,
  LEGACY_DEFAULT_TEMPLATE_BODIES,
  MAX_RECENT_JOBS,
  STORAGE_KEY
} from "./constants";
import type { ExtensionState, JobContext, JobDraft, MessageTemplate, TemplateId } from "./types";
import { cleanLinkedInUrl, createJobId, trimToEmpty } from "./utils";

function now(): string {
  return new Date().toISOString();
}

function createInitialState(): ExtensionState {
  return {
    jobs: [],
    activeJobId: null,
    templates: getDefaultTemplates()
  };
}

function isValidJob(job: Partial<JobContext> | undefined): job is JobContext {
  return Boolean(
    job &&
      trimToEmpty(job.id) &&
      trimToEmpty(job.companyName) &&
      trimToEmpty(job.jobTitle) &&
      trimToEmpty(job.jobLink) &&
      trimToEmpty(job.capturedAt)
  );
}

function normalizeTemplates(
  templates: Partial<Record<TemplateId, Partial<MessageTemplate>>> | undefined
): Record<TemplateId, MessageTemplate> {
  const defaults = getDefaultTemplates();
  const employeeBody = templates?.employee?.body?.trim();
  const hrBody = templates?.hr?.body?.trim();
  const shouldResetEmployeeToDefault =
    !employeeBody || employeeBody === LEGACY_DEFAULT_TEMPLATE_BODIES.employee;
  const shouldResetHrToDefault = !hrBody || hrBody === LEGACY_DEFAULT_TEMPLATE_BODIES.hr;
  const normalizedEmployeeBody = shouldResetEmployeeToDefault
    ? defaults.employee.body
    : employeeBody;
  const normalizedHrBody = shouldResetHrToDefault ? defaults.hr.body : hrBody;

  return {
    employee: {
      ...defaults.employee,
      ...templates?.employee,
      id: "employee",
      label: templates?.employee?.label?.trim() || defaults.employee.label,
      body: normalizedEmployeeBody,
      updatedAt: shouldResetEmployeeToDefault
        ? defaults.employee.updatedAt
        : templates?.employee?.updatedAt || defaults.employee.updatedAt
    },
    hr: {
      ...defaults.hr,
      ...templates?.hr,
      id: "hr",
      label: templates?.hr?.label?.trim() || defaults.hr.label,
      body: normalizedHrBody,
      updatedAt: shouldResetHrToDefault
        ? defaults.hr.updatedAt
        : templates?.hr?.updatedAt || defaults.hr.updatedAt
    }
  };
}

function normalizeState(rawState: Partial<ExtensionState> | undefined): ExtensionState {
  const jobs = Array.isArray(rawState?.jobs)
    ? rawState.jobs.filter(isValidJob).slice(0, MAX_RECENT_JOBS)
    : [];

  const activeJobId = jobs.some((job) => job.id === rawState?.activeJobId)
    ? rawState?.activeJobId ?? null
    : jobs[0]?.id ?? null;

  return {
    jobs,
    activeJobId,
    templates: normalizeTemplates(rawState?.templates)
  };
}

async function writeState(state: ExtensionState): Promise<ExtensionState> {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
  return state;
}

export async function ensureInitialized(): Promise<ExtensionState> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const existingState = result[STORAGE_KEY] as Partial<ExtensionState> | undefined;
  const normalizedState = normalizeState(existingState);

  if (!existingState) {
    return writeState(createInitialState());
  }

  if (JSON.stringify(existingState) !== JSON.stringify(normalizedState)) {
    return writeState(normalizedState);
  }

  return normalizedState;
}

export async function getState(): Promise<ExtensionState> {
  return ensureInitialized();
}

export function getActiveJob(state: ExtensionState): JobContext | null {
  if (!state.jobs.length) {
    return null;
  }

  return state.jobs.find((job) => job.id === state.activeJobId) ?? state.jobs[0];
}

export async function setActiveJob(jobId: string): Promise<ExtensionState> {
  const state = await getState();

  if (!state.jobs.some((job) => job.id === jobId)) {
    return state;
  }

  return writeState({
    ...state,
    activeJobId: jobId
  });
}

export async function saveTemplates(
  updates: Partial<Record<TemplateId, string>>
): Promise<ExtensionState> {
  const state = await getState();
  const timestamp = now();

  return writeState({
    ...state,
    templates: {
      employee: {
        ...state.templates.employee,
        body: updates.employee?.trim() || state.templates.employee.body,
        updatedAt: updates.employee ? timestamp : state.templates.employee.updatedAt
      },
      hr: {
        ...state.templates.hr,
        body: updates.hr?.trim() || state.templates.hr.body,
        updatedAt: updates.hr ? timestamp : state.templates.hr.updatedAt
      }
    }
  });
}

export async function saveJobDraft(draft: JobDraft): Promise<ExtensionState> {
  const companyName = trimToEmpty(draft.companyName);
  const jobTitle = trimToEmpty(draft.jobTitle);
  const jobLink = cleanLinkedInUrl(trimToEmpty(draft.jobLink));

  if (!companyName || !jobTitle || !jobLink) {
    throw new Error("Company name, job title, and job link are required.");
  }

  const job: JobContext = {
    id: createJobId(companyName, jobTitle, jobLink),
    companyName,
    jobTitle,
    jobLink,
    capturedAt: now()
  };

  const state = await getState();
  const remainingJobs = state.jobs.filter((existingJob) => existingJob.id !== job.id);
  const jobs = [job, ...remainingJobs].slice(0, MAX_RECENT_JOBS);

  return writeState({
    ...state,
    jobs,
    activeJobId: job.id
  });
}
