import {
  createEmptyProfile,
  LEGACY_STORAGE_KEY,
  MAX_OUTREACH_RECORDS,
  MAX_RECENT_JOBS,
  MAX_TEMPLATES,
  STARTER_TEMPLATES,
  STORAGE_KEY
} from "./constants";
import type {
  BackupPayload,
  CustomField,
  ExtensionState,
  JobContext,
  JobDraft,
  MessageTemplate,
  NetworkSnapshot,
  NetworkSyncResult,
  NetworkSyncState,
  OutreachRecord,
  OutreachStage,
  Settings,
  TemplateCategory,
  UserProfile
} from "./types";
import { OUTREACH_STAGES, SCHEMA_VERSION } from "./types";
import {
  canonicalProfileUrl,
  cleanLinkedInUrl,
  createId,
  createJobId,
  dedupeWhitespace,
  nowIso,
  trimToEmpty
} from "./utils";

const CATEGORIES: TemplateCategory[] = [
  "referral",
  "hr",
  "connection-note",
  "follow-up",
  "custom"
];

/** Shape written by 0.1.x, kept only so `migrateLegacyState` can read it. */
interface LegacyState {
  jobs?: Partial<JobContext>[];
  activeJobId?: string | null;
  templates?: Record<string, { label?: string; body?: string; updatedAt?: string }>;
}

function buildStarterTemplates(): MessageTemplate[] {
  const timestamp = nowIso();

  return STARTER_TEMPLATES.map((starter) => ({
    id: starter.id,
    label: starter.label,
    category: starter.category,
    body: starter.body,
    createdAt: timestamp,
    updatedAt: timestamp
  }));
}

function createDefaultSettings(): Settings {
  return { detectAcceptances: true };
}

function createDefaultNetworkSync(): NetworkSyncState {
  return { lastConnectionsSyncAt: null, lastInvitationsSyncAt: null, lastResult: null };
}

export function createInitialState(): ExtensionState {
  const templates = buildStarterTemplates();

  return {
    schemaVersion: SCHEMA_VERSION,
    profile: createEmptyProfile(),
    jobs: [],
    activeJobId: null,
    templates,
    activeTemplateId: templates[0]?.id ?? null,
    outreach: [],
    settings: createDefaultSettings(),
    networkSync: createDefaultNetworkSync(),
    onboardingCompletedAt: null
  };
}

function normalizeProfile(raw: Partial<UserProfile> | undefined): UserProfile {
  const base = createEmptyProfile();
  const customFields: CustomField[] = Array.isArray(raw?.customFields)
    ? raw.customFields
        .filter((field): field is CustomField => Boolean(field && trimToEmpty(field.key)))
        .map((field) => ({
          id: trimToEmpty(field.id) || createId("field"),
          // Placeholder tokens are matched with \w, so anything else cannot be referenced.
          key: trimToEmpty(field.key).replace(/[^\w]/g, ""),
          value: trimToEmpty(field.value)
        }))
        .filter((field) => Boolean(field.key))
    : [];

  return {
    fullName: trimToEmpty(raw?.fullName) || base.fullName,
    headline: trimToEmpty(raw?.headline) || base.headline,
    yearsOfExperience: trimToEmpty(raw?.yearsOfExperience) || base.yearsOfExperience,
    primarySkills: trimToEmpty(raw?.primarySkills) || base.primarySkills,
    email: trimToEmpty(raw?.email) || base.email,
    phone: trimToEmpty(raw?.phone) || base.phone,
    linkedInUrl: trimToEmpty(raw?.linkedInUrl) || base.linkedInUrl,
    resumeUrl: trimToEmpty(raw?.resumeUrl) || base.resumeUrl,
    portfolioUrl: trimToEmpty(raw?.portfolioUrl) || base.portfolioUrl,
    githubUrl: trimToEmpty(raw?.githubUrl) || base.githubUrl,
    introVideoUrl: trimToEmpty(raw?.introVideoUrl) || base.introVideoUrl,
    customFields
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

function normalizeTemplate(raw: Partial<MessageTemplate> | undefined): MessageTemplate | null {
  const body = raw?.body ?? "";

  if (!trimToEmpty(body)) {
    return null;
  }

  const timestamp = nowIso();
  const category = CATEGORIES.includes(raw?.category as TemplateCategory)
    ? (raw?.category as TemplateCategory)
    : "custom";

  return {
    id: trimToEmpty(raw?.id) || createId("tpl"),
    label: trimToEmpty(raw?.label) || "Untitled template",
    category,
    body,
    createdAt: trimToEmpty(raw?.createdAt) || timestamp,
    updatedAt: trimToEmpty(raw?.updatedAt) || timestamp
  };
}

function normalizeTemplates(raw: unknown): MessageTemplate[] {
  if (!Array.isArray(raw)) {
    return buildStarterTemplates();
  }

  const seenIds = new Set<string>();
  const templates = raw
    .map((entry) => normalizeTemplate(entry as Partial<MessageTemplate>))
    .filter((template): template is MessageTemplate => template !== null)
    .filter((template) => {
      if (seenIds.has(template.id)) {
        return false;
      }

      seenIds.add(template.id);
      return true;
    })
    .slice(0, MAX_TEMPLATES);

  return templates.length ? templates : buildStarterTemplates();
}


function stageRank(stage: OutreachStage): number {
  return OUTREACH_STAGES.indexOf(stage);
}

/**
 * Identity for a person. A profile URL is authoritative when we have one;
 * otherwise fall back to their name scoped to the company, which is the best
 * available guess and keeps the same person from appearing twice per company.
 */
function outreachIdentity(profileUrl: string, personName: string, companyName: string): string {
  const canonical = canonicalProfileUrl(profileUrl);

  if (canonical) {
    return `url:${canonical}`;
  }

  return `name:${dedupeWhitespace(personName).toLowerCase()}|${dedupeWhitespace(
    companyName
  ).toLowerCase()}`;
}

function normalizeOutreachRecord(
  raw: Partial<OutreachRecord> | undefined
): OutreachRecord | null {
  const personName = dedupeWhitespace(raw?.personName ?? "");

  if (!personName) {
    return null;
  }

  const timestamp = trimToEmpty(raw?.lastTouchedAt) || nowIso();
  const stage = OUTREACH_STAGES.includes(raw?.stage as OutreachStage)
    ? (raw?.stage as OutreachStage)
    : "messaged";
  const touchCount = Number.isFinite(raw?.touchCount) ? Math.max(1, Number(raw?.touchCount)) : 1;

  return {
    id: trimToEmpty(raw?.id) || createId("out"),
    personName,
    profileUrl: canonicalProfileUrl(raw?.profileUrl ?? ""),
    companyName: trimToEmpty(raw?.companyName),
    jobId: trimToEmpty(raw?.jobId) || null,
    jobTitle: trimToEmpty(raw?.jobTitle),
    templateId: trimToEmpty(raw?.templateId) || null,
    stage,
    invitedAt: trimToEmpty(raw?.invitedAt) || null,
    messagedAt: trimToEmpty(raw?.messagedAt) || null,
    acceptedAt: trimToEmpty(raw?.acceptedAt) || null,
    repliedAt: trimToEmpty(raw?.repliedAt) || null,
    lastTouchedAt: timestamp,
    touchCount,
    invitePendingSeenAt: trimToEmpty(raw?.invitePendingSeenAt) || null,
    acceptedAutomatically: raw?.acceptedAutomatically === true,
    notes: trimToEmpty(raw?.notes)
  };
}

function normalizeOutreach(raw: unknown): OutreachRecord[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const seenIds = new Set<string>();

  return raw
    .map((entry) => normalizeOutreachRecord(entry as Partial<OutreachRecord>))
    .filter((record): record is OutreachRecord => record !== null)
    .filter((record) => {
      if (seenIds.has(record.id)) {
        return false;
      }

      seenIds.add(record.id);
      return true;
    })
    .sort((left, right) => right.lastTouchedAt.localeCompare(left.lastTouchedAt))
    .slice(0, MAX_OUTREACH_RECORDS);
}

function normalizeState(raw: Partial<ExtensionState> | undefined): ExtensionState {
  const jobs = Array.isArray(raw?.jobs)
    ? raw.jobs.filter(isValidJob).slice(0, MAX_RECENT_JOBS)
    : [];
  const templates = normalizeTemplates(raw?.templates);

  const activeJobId = jobs.some((job) => job.id === raw?.activeJobId)
    ? raw?.activeJobId ?? null
    : jobs[0]?.id ?? null;
  const activeTemplateId = templates.some((template) => template.id === raw?.activeTemplateId)
    ? raw?.activeTemplateId ?? null
    : templates[0]?.id ?? null;

  return {
    schemaVersion: SCHEMA_VERSION,
    profile: normalizeProfile(raw?.profile),
    jobs,
    activeJobId,
    templates,
    activeTemplateId,
    outreach: normalizeOutreach(raw?.outreach),
    settings: {
      detectAcceptances: raw?.settings?.detectAcceptances !== false
    },
    networkSync: {
      lastConnectionsSyncAt: trimToEmpty(raw?.networkSync?.lastConnectionsSyncAt) || null,
      lastInvitationsSyncAt: trimToEmpty(raw?.networkSync?.lastInvitationsSyncAt) || null,
      lastResult: raw?.networkSync?.lastResult ?? null
    },
    onboardingCompletedAt: trimToEmpty(raw?.onboardingCompletedAt) || null
  };
}

/**
 * Carries a 0.1.x install forward. The old build stored exactly two templates
 * under fixed `employee` / `hr` keys, with the user's personal details typed
 * directly into the bodies — those bodies are preserved verbatim rather than
 * reset, so an upgrade never loses someone's wording.
 */
function migrateLegacyState(legacy: LegacyState): ExtensionState {
  const timestamp = nowIso();
  const legacyLabels: Record<string, { label: string; category: TemplateCategory }> = {
    employee: { label: "Referral request (employee)", category: "referral" },
    hr: { label: "Recruiter / HR outreach", category: "hr" }
  };

  const templates = Object.entries(legacy.templates ?? {})
    .map(([key, value]) => {
      const known = legacyLabels[key];

      return normalizeTemplate({
        id: `tpl_migrated_${key}`,
        label: trimToEmpty(value?.label) || known?.label || key,
        category: known?.category ?? "custom",
        body: value?.body ?? "",
        createdAt: trimToEmpty(value?.updatedAt) || timestamp,
        updatedAt: trimToEmpty(value?.updatedAt) || timestamp
      });
    })
    .filter((template): template is MessageTemplate => template !== null);

  return normalizeState({
    schemaVersion: SCHEMA_VERSION,
    profile: createEmptyProfile(),
    jobs: (legacy.jobs ?? []).filter(isValidJob),
    activeJobId: legacy.activeJobId ?? null,
    templates: templates.length ? templates : buildStarterTemplates(),
    activeTemplateId: null,
    outreach: [],
    settings: createDefaultSettings(),
    networkSync: createDefaultNetworkSync(),
    onboardingCompletedAt: null
  });
}

async function writeState(state: ExtensionState): Promise<ExtensionState> {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
  return state;
}

export async function ensureInitialized(): Promise<ExtensionState> {
  const stored = await chrome.storage.local.get([STORAGE_KEY, LEGACY_STORAGE_KEY]);
  const current = stored[STORAGE_KEY] as Partial<ExtensionState> | undefined;

  if (current) {
    const normalized = normalizeState(current);

    if (JSON.stringify(current) !== JSON.stringify(normalized)) {
      return writeState(normalized);
    }

    return normalized;
  }

  const legacy = stored[LEGACY_STORAGE_KEY] as LegacyState | undefined;

  if (legacy) {
    const migrated = await writeState(migrateLegacyState(legacy));
    await chrome.storage.local.remove(LEGACY_STORAGE_KEY);
    return migrated;
  }

  return writeState(createInitialState());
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

export function getActiveTemplate(state: ExtensionState): MessageTemplate | null {
  if (!state.templates.length) {
    return null;
  }

  return (
    state.templates.find((template) => template.id === state.activeTemplateId) ?? state.templates[0]
  );
}

export function isProfileReady(profile: UserProfile): boolean {
  return Boolean(trimToEmpty(profile.fullName));
}

export async function setActiveJob(jobId: string): Promise<ExtensionState> {
  const state = await getState();

  if (!state.jobs.some((job) => job.id === jobId)) {
    return state;
  }

  return writeState({ ...state, activeJobId: jobId });
}

export async function setActiveTemplate(templateId: string): Promise<ExtensionState> {
  const state = await getState();

  if (!state.templates.some((template) => template.id === templateId)) {
    return state;
  }

  return writeState({ ...state, activeTemplateId: templateId });
}

export async function saveProfile(profile: UserProfile): Promise<ExtensionState> {
  const state = await getState();
  const normalized = normalizeProfile(profile);

  return writeState({
    ...state,
    profile: normalized,
    onboardingCompletedAt:
      state.onboardingCompletedAt ?? (isProfileReady(normalized) ? nowIso() : null)
  });
}

export async function completeOnboarding(): Promise<ExtensionState> {
  const state = await getState();
  return writeState({ ...state, onboardingCompletedAt: state.onboardingCompletedAt ?? nowIso() });
}

export interface TemplateInput {
  label: string;
  category: TemplateCategory;
  body: string;
}

export async function createTemplate(input: TemplateInput): Promise<ExtensionState> {
  const state = await getState();

  if (state.templates.length >= MAX_TEMPLATES) {
    throw new Error(`You can keep up to ${MAX_TEMPLATES} templates. Delete one to add another.`);
  }

  const timestamp = nowIso();
  const template: MessageTemplate = {
    id: createId("tpl"),
    label: trimToEmpty(input.label) || "Untitled template",
    category: input.category,
    body: input.body,
    createdAt: timestamp,
    updatedAt: timestamp
  };

  return writeState({
    ...state,
    templates: [...state.templates, template],
    activeTemplateId: template.id
  });
}

export async function updateTemplate(
  templateId: string,
  updates: Partial<TemplateInput>
): Promise<ExtensionState> {
  const state = await getState();
  const timestamp = nowIso();

  return writeState({
    ...state,
    templates: state.templates.map((template) =>
      template.id === templateId
        ? {
            ...template,
            label: updates.label === undefined ? template.label : trimToEmpty(updates.label) || template.label,
            category: updates.category ?? template.category,
            body: updates.body ?? template.body,
            updatedAt: timestamp
          }
        : template
    )
  });
}

export async function deleteTemplate(templateId: string): Promise<ExtensionState> {
  const state = await getState();
  const templates = state.templates.filter((template) => template.id !== templateId);

  if (!templates.length) {
    throw new Error("Keep at least one template. Edit this one instead of deleting it.");
  }

  return writeState({
    ...state,
    templates,
    activeTemplateId:
      state.activeTemplateId === templateId ? templates[0]?.id ?? null : state.activeTemplateId
  });
}

export async function duplicateTemplate(templateId: string): Promise<ExtensionState> {
  const state = await getState();
  const source = state.templates.find((template) => template.id === templateId);

  if (!source) {
    return state;
  }

  return createTemplate({
    label: `${source.label} (copy)`,
    category: source.category,
    body: source.body
  });
}

export async function saveJobDraft(draft: JobDraft): Promise<ExtensionState> {
  const companyName = trimToEmpty(draft.companyName);
  const jobTitle = trimToEmpty(draft.jobTitle);
  const jobLink = cleanLinkedInUrl(trimToEmpty(draft.jobLink));

  if (!companyName || !jobTitle) {
    throw new Error("Company name and job title are required.");
  }

  const job: JobContext = {
    id: createJobId(companyName, jobTitle, jobLink),
    companyName,
    jobTitle,
    jobLink,
    capturedAt: nowIso()
  };

  const state = await getState();
  const remaining = state.jobs.filter((existing) => existing.id !== job.id);

  return writeState({
    ...state,
    jobs: [job, ...remaining].slice(0, MAX_RECENT_JOBS),
    activeJobId: job.id
  });
}

export async function deleteJob(jobId: string): Promise<ExtensionState> {
  const state = await getState();
  const jobs = state.jobs.filter((job) => job.id !== jobId);

  return writeState({
    ...state,
    jobs,
    activeJobId: state.activeJobId === jobId ? jobs[0]?.id ?? null : state.activeJobId
  });
}

export async function clearJobs(): Promise<ExtensionState> {
  const state = await getState();
  return writeState({ ...state, jobs: [], activeJobId: null });
}


export interface OutreachInput {
  personName: string;
  profileUrl: string;
  companyName: string;
  jobId: string | null;
  jobTitle: string;
  templateId: string | null;
  templateCategory: TemplateCategory;
}

/**
 * A connection request note means the invitation is going out now; every other
 * kind of template means a message is being sent to someone already connected.
 */
function stageForCategory(category: TemplateCategory): OutreachStage {
  return category === "connection-note" ? "invited" : "messaged";
}

export function findOutreachMatch(
  records: OutreachRecord[],
  profileUrl: string,
  personName: string,
  companyName: string
): OutreachRecord | null {
  const identity = outreachIdentity(profileUrl, personName, companyName);

  return (
    records.find(
      (record) =>
        outreachIdentity(record.profileUrl, record.personName, record.companyName) === identity
    ) ?? null
  );
}

/**
 * Records that a message was copied for someone. Copying again for the same
 * person updates the existing record rather than adding a second one, and a
 * stage never moves backwards — a reply already logged is not undone by
 * copying a follow-up.
 */
export async function logOutreach(input: OutreachInput): Promise<ExtensionState> {
  const personName = dedupeWhitespace(input.personName);

  if (!personName) {
    return getState();
  }

  const state = await getState();
  const timestamp = nowIso();
  const profileUrl = canonicalProfileUrl(input.profileUrl);
  const companyName = trimToEmpty(input.companyName);
  const targetStage = stageForCategory(input.templateCategory);
  const existing = findOutreachMatch(state.outreach, profileUrl, personName, companyName);

  if (existing) {
    // Only ever advance, and never past `messaged` — acceptances and replies
    // are the user's to record.
    const stage =
      stageRank(targetStage) > stageRank(existing.stage) ? targetStage : existing.stage;

    const updated: OutreachRecord = {
      ...existing,
      personName,
      profileUrl: profileUrl || existing.profileUrl,
      companyName: companyName || existing.companyName,
      jobId: input.jobId ?? existing.jobId,
      jobTitle: trimToEmpty(input.jobTitle) || existing.jobTitle,
      templateId: input.templateId ?? existing.templateId,
      stage,
      invitedAt: targetStage === "invited" ? existing.invitedAt ?? timestamp : existing.invitedAt,
      messagedAt:
        targetStage === "messaged" ? existing.messagedAt ?? timestamp : existing.messagedAt,
      lastTouchedAt: timestamp,
      touchCount: existing.touchCount + 1
    };

    return writeState({
      ...state,
      outreach: [updated, ...state.outreach.filter((record) => record.id !== existing.id)]
    });
  }

  const record: OutreachRecord = {
    id: createId("out"),
    personName,
    profileUrl,
    companyName,
    jobId: input.jobId,
    jobTitle: trimToEmpty(input.jobTitle),
    templateId: input.templateId,
    stage: targetStage,
    invitedAt: targetStage === "invited" ? timestamp : null,
    messagedAt: targetStage === "messaged" ? timestamp : null,
    acceptedAt: null,
    repliedAt: null,
    lastTouchedAt: timestamp,
    touchCount: 1,
    invitePendingSeenAt: null,
    acceptedAutomatically: false,
    notes: ""
  };

  return writeState({
    ...state,
    outreach: [record, ...state.outreach].slice(0, MAX_OUTREACH_RECORDS)
  });
}

/** Stamps the timestamp that goes with a stage, when moving there by hand. */
export async function setOutreachStage(
  recordId: string,
  stage: OutreachStage
): Promise<ExtensionState> {
  const state = await getState();
  const timestamp = nowIso();

  return writeState({
    ...state,
    outreach: state.outreach.map((record) =>
      record.id === recordId
        ? {
            ...record,
            stage,
            invitedAt: stage === "invited" ? record.invitedAt ?? timestamp : record.invitedAt,
            acceptedAt: stage === "accepted" ? record.acceptedAt ?? timestamp : record.acceptedAt,
            messagedAt: stage === "messaged" ? record.messagedAt ?? timestamp : record.messagedAt,
            repliedAt: stage === "replied" ? record.repliedAt ?? timestamp : record.repliedAt,
            lastTouchedAt: timestamp
          }
        : record
    )
  });
}

export async function updateOutreachNotes(
  recordId: string,
  notes: string
): Promise<ExtensionState> {
  const state = await getState();

  return writeState({
    ...state,
    outreach: state.outreach.map((record) =>
      record.id === recordId ? { ...record, notes: trimToEmpty(notes) } : record
    )
  });
}

export async function deleteOutreachRecord(recordId: string): Promise<ExtensionState> {
  const state = await getState();

  return writeState({
    ...state,
    outreach: state.outreach.filter((record) => record.id !== recordId)
  });
}

export async function clearOutreach(): Promise<ExtensionState> {
  const state = await getState();
  return writeState({ ...state, outreach: [] });
}


export async function setDetectAcceptances(enabled: boolean): Promise<ExtensionState> {
  const state = await getState();
  return writeState({ ...state, settings: { ...state.settings, detectAcceptances: enabled } });
}

/**
 * Folds a network page snapshot into the outreach log.
 *
 * The one rule that governs this function: **conclusions are only ever drawn
 * from a person being present in a snapshot, never from being absent.** Both
 * LinkedIn network pages paginate, so a snapshot is a partial view — treating
 * absence as meaningful would mark most of the log withdrawn on every sync.
 *
 * Present in connections + logged as `invited`  -> accepted.
 * Present in sent invitations                   -> still pending, timestamp only.
 */
export async function reconcileNetworkSnapshot(
  snapshot: NetworkSnapshot
): Promise<ExtensionState> {
  const state = await getState();

  if (!state.settings.detectAcceptances) {
    return state;
  }

  const timestamp = snapshot.capturedAt || nowIso();
  const seen = new Map<string, string>();

  for (const person of snapshot.people) {
    const profileUrl = canonicalProfileUrl(person.profileUrl);

    if (profileUrl) {
      seen.set(profileUrl, dedupeWhitespace(person.name));
    }
  }

  const newlyAccepted: string[] = [];
  let matched = 0;

  const outreach = state.outreach.map((record) => {
    if (!record.profileUrl || !seen.has(record.profileUrl)) {
      return record;
    }

    matched += 1;

    if (snapshot.kind === "sent-invitations") {
      return { ...record, invitePendingSeenAt: timestamp };
    }

    // Appearing in the connections list is proof the invitation was accepted.
    // Anything further along the funnel already implies acceptance, so only
    // `invited` moves.
    if (record.stage !== "invited") {
      return record;
    }

    newlyAccepted.push(record.personName);

    return {
      ...record,
      stage: "accepted" as OutreachStage,
      acceptedAt: record.acceptedAt ?? timestamp,
      acceptedAutomatically: true,
      lastTouchedAt: timestamp
    };
  });

  const result: NetworkSyncResult = {
    at: timestamp,
    kind: snapshot.kind,
    seen: seen.size,
    matched,
    newlyAccepted
  };

  return writeState({
    ...state,
    outreach,
    networkSync: {
      ...state.networkSync,
      lastConnectionsSyncAt:
        snapshot.kind === "connections" ? timestamp : state.networkSync.lastConnectionsSyncAt,
      lastInvitationsSyncAt:
        snapshot.kind === "sent-invitations"
          ? timestamp
          : state.networkSync.lastInvitationsSyncAt,
      lastResult: result
    }
  });
}

/** People who accepted but have not been messaged — what the badge counts. */
export function countReadyToMessage(state: ExtensionState): number {
  return state.outreach.filter((record) => record.stage === "accepted").length;
}

export async function dismissSyncResult(): Promise<ExtensionState> {
  const state = await getState();
  return writeState({ ...state, networkSync: { ...state.networkSync, lastResult: null } });
}

export function buildBackup(state: ExtensionState): BackupPayload {
  return {
    kind: "referral-sidekick-backup",
    schemaVersion: SCHEMA_VERSION,
    exportedAt: nowIso(),
    profile: state.profile,
    templates: state.templates
  };
}

export async function restoreBackup(raw: string): Promise<ExtensionState> {
  let parsed: Partial<BackupPayload>;

  try {
    parsed = JSON.parse(raw) as Partial<BackupPayload>;
  } catch {
    throw new Error("That file is not valid JSON.");
  }

  if (parsed.kind !== "referral-sidekick-backup") {
    throw new Error("That file was not exported from Referral Sidekick.");
  }

  const state = await getState();

  return writeState(
    normalizeState({
      ...state,
      profile: parsed.profile ?? state.profile,
      templates: Array.isArray(parsed.templates) ? parsed.templates : state.templates,
      activeTemplateId: null
    })
  );
}

export async function resetEverything(): Promise<ExtensionState> {
  await chrome.storage.local.remove([STORAGE_KEY, LEGACY_STORAGE_KEY]);
  return writeState(createInitialState());
}
