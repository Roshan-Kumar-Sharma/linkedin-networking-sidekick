import assert from "node:assert/strict";
import test from "node:test";
import { installChromeStub } from "./helpers";

const LEGACY_KEY = "linkedinMessageHelperState";
const STATE_KEY = "referralSidekickState";

const legacyEmployeeBody =
  "Hello {{name}},\nI'm applying for {{job_position}} at {{company_name}}.\nResume: https://drive.google.com/file/d/personal/view";

test("a fresh install seeds starter templates and no personal data", async () => {
  installChromeStub();
  const { ensureInitialized } = await import("../src/shared/storage");
  const state = await ensureInitialized();

  assert.equal(state.schemaVersion, 4);
  assert.equal(state.profile.fullName, "");
  assert.equal(state.jobs.length, 0);
  assert.ok(state.templates.length >= 4);
  assert.deepEqual(state.outreach, []);
  assert.equal(state.onboardingCompletedAt, null);

  const serialized = JSON.stringify(state);
  assert.ok(!serialized.includes("drive.google.com"), "starter templates must not ship a resume link");
  assert.ok(!/\+91|@gmail\.com/.test(serialized), "starter templates must not ship contact details");
});

test("a 0.1.x install keeps its template bodies and jobs verbatim", async () => {
  const memory = installChromeStub({
    [LEGACY_KEY]: {
      activeJobId: "job_old",
      jobs: [
        {
          id: "job_old",
          companyName: "Acme Corp",
          jobTitle: "Backend Engineer",
          jobLink: "https://www.linkedin.com/jobs/view/1",
          capturedAt: "2026-01-01T00:00:00.000Z"
        }
      ],
      templates: {
        employee: { label: "Employee referral", body: legacyEmployeeBody, updatedAt: "2026-01-01T00:00:00.000Z" },
        hr: { label: "HR", body: "Hello {{name}}, HR body", updatedAt: "2026-01-01T00:00:00.000Z" }
      }
    }
  });

  const { ensureInitialized } = await import("../src/shared/storage");
  const state = await ensureInitialized();

  assert.equal(state.templates.length, 2);
  assert.equal(state.templates[0]?.body, legacyEmployeeBody, "the user's wording must survive the upgrade");
  assert.equal(state.templates[0]?.category, "referral");
  assert.equal(state.templates[1]?.category, "hr");
  assert.equal(state.jobs.length, 1);
  assert.equal(state.activeJobId, "job_old");
  assert.equal(memory[LEGACY_KEY], undefined, "the legacy key is cleared after migrating");
  assert.ok(memory[STATE_KEY], "the migrated state is persisted");
});

test("migrating twice is a no-op", async () => {
  installChromeStub({
    [LEGACY_KEY]: {
      templates: { employee: { body: legacyEmployeeBody } }
    }
  });

  const { ensureInitialized } = await import("../src/shared/storage");
  const first = await ensureInitialized();
  const second = await ensureInitialized();

  assert.deepEqual(first, second);
});

test("template create, update, duplicate, and delete", async () => {
  installChromeStub();
  const storage = await import("../src/shared/storage");

  await storage.ensureInitialized();
  const created = await storage.createTemplate({
    label: "Alumni intro",
    category: "custom",
    body: "Hi {{recipientFirstName}}"
  });

  const template = created.templates.at(-1);
  assert.ok(template);
  assert.equal(created.activeTemplateId, template.id);

  const updated = await storage.updateTemplate(template.id, { body: "Updated body" });
  assert.equal(updated.templates.find((entry) => entry.id === template.id)?.body, "Updated body");

  const duplicated = await storage.duplicateTemplate(template.id);
  assert.equal(duplicated.templates.length, created.templates.length + 1);
  assert.equal(duplicated.templates.at(-1)?.label, "Alumni intro (copy)");

  const deleted = await storage.deleteTemplate(template.id);
  assert.ok(!deleted.templates.some((entry) => entry.id === template.id));
});

test("the last template cannot be deleted", async () => {
  installChromeStub();
  const storage = await import("../src/shared/storage");
  let state = await storage.ensureInitialized();

  for (const template of state.templates.slice(0, -1)) {
    state = await storage.deleteTemplate(template.id);
  }

  assert.equal(state.templates.length, 1);
  await assert.rejects(() => storage.deleteTemplate(state.templates[0]!.id), /at least one template/i);
});

test("saving a job dedupes on company, title, and link", async () => {
  installChromeStub();
  const storage = await import("../src/shared/storage");
  await storage.ensureInitialized();

  const draft = {
    companyName: "Acme Corp",
    jobTitle: "Backend Engineer",
    jobLink: "https://www.linkedin.com/jobs/view/1?refId=abc"
  };

  await storage.saveJobDraft(draft);
  const state = await storage.saveJobDraft(draft);

  assert.equal(state.jobs.length, 1);
  assert.equal(
    state.jobs[0]?.jobLink,
    "https://www.linkedin.com/jobs/view/1",
    "tracking parameters are stripped from the saved link"
  );
});

test("a job without a company or title is rejected", async () => {
  installChromeStub();
  const storage = await import("../src/shared/storage");
  await storage.ensureInitialized();

  await assert.rejects(
    () => storage.saveJobDraft({ companyName: "", jobTitle: "Engineer", jobLink: "https://x.test" }),
    /required/i
  );
});

test("custom field keys are stripped to placeholder-safe characters", async () => {
  installChromeStub();
  const storage = await import("../src/shared/storage");
  const state = await storage.ensureInitialized();

  const saved = await storage.saveProfile({
    ...state.profile,
    fullName: "Ada",
    customFields: [
      { id: "f1", key: "notice period!", value: "30 days" },
      { id: "f2", key: "   ", value: "dropped" }
    ]
  });

  assert.equal(saved.profile.customFields.length, 1);
  assert.equal(saved.profile.customFields[0]?.key, "noticeperiod");
});

test("backup round-trips profile and templates", async () => {
  installChromeStub();
  const storage = await import("../src/shared/storage");
  const initial = await storage.ensureInitialized();

  await storage.saveProfile({ ...initial.profile, fullName: "Ada Lovelace", resumeUrl: "https://cv.test" });
  const withTemplate = await storage.createTemplate({
    label: "Alumni intro",
    category: "custom",
    body: "Hi"
  });

  const backup = storage.buildBackup(withTemplate);
  await storage.resetEverything();
  const restored = await storage.restoreBackup(JSON.stringify(backup));

  assert.equal(restored.profile.fullName, "Ada Lovelace");
  assert.ok(restored.templates.some((template) => template.label === "Alumni intro"));
});

test("importing a foreign JSON file is refused", async () => {
  installChromeStub();
  const storage = await import("../src/shared/storage");
  await storage.ensureInitialized();

  await assert.rejects(() => storage.restoreBackup("{\"kind\":\"something-else\"}"), /not exported from/i);
  await assert.rejects(() => storage.restoreBackup("not json"), /valid JSON/i);
});

test("corrupt stored state is repaired instead of crashing", async () => {
  installChromeStub({
    [STATE_KEY]: { schemaVersion: 2, jobs: "nope", templates: 42, profile: null, outreach: "no" }
  });

  const { ensureInitialized } = await import("../src/shared/storage");
  const state = await ensureInitialized();

  assert.deepEqual(state.jobs, []);
  assert.ok(state.templates.length >= 4);
  assert.deepEqual(state.outreach, []);
  assert.equal(state.profile.fullName, "");
});

test("a v2 install gains an empty outreach log without losing anything", async () => {
  installChromeStub({
    [STATE_KEY]: {
      schemaVersion: 2,
      profile: { fullName: "Ada Lovelace", customFields: [] },
      jobs: [
        {
          id: "job_old",
          companyName: "Acme Corp",
          jobTitle: "Backend Engineer",
          jobLink: "https://www.linkedin.com/jobs/view/1",
          capturedAt: "2026-01-01T00:00:00.000Z"
        }
      ],
      activeJobId: "job_old",
      templates: [
        {
          id: "tpl_kept",
          label: "Mine",
          category: "referral",
          body: "Hi {{recipientFirstName}}",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z"
        }
      ],
      activeTemplateId: "tpl_kept",
      onboardingCompletedAt: "2026-01-01T00:00:00.000Z"
    }
  });

  const { ensureInitialized } = await import("../src/shared/storage");
  const state = await ensureInitialized();

  assert.equal(state.schemaVersion, 4);
  assert.deepEqual(state.outreach, []);
  assert.equal(state.profile.fullName, "Ada Lovelace");
  assert.equal(state.templates.length, 1);
  assert.equal(state.templates[0]?.body, "Hi {{recipientFirstName}}");
  assert.equal(state.jobs.length, 1);
  assert.equal(state.onboardingCompletedAt, "2026-01-01T00:00:00.000Z");
});
