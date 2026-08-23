import assert from "node:assert/strict";
import test from "node:test";
import { buildTemplateVariables, inspectTemplate, renderTemplate } from "../src/shared/template";
import { createEmptyProfile } from "../src/shared/constants";
import type { JobContext } from "../src/shared/types";

const job: JobContext = {
  id: "job_1",
  companyName: "Acme Corp",
  jobTitle: "Backend Engineer",
  jobLink: "https://www.linkedin.com/jobs/view/1",
  capturedAt: new Date().toISOString()
};

function variables(overrides: Partial<ReturnType<typeof createEmptyProfile>> = {}) {
  return buildTemplateVariables({
    profile: { ...createEmptyProfile(), fullName: "Ada Lovelace", ...overrides },
    job,
    recipientName: "Priya Raman Iyer"
  });
}

test("substitutes canonical placeholders", () => {
  const output = renderTemplate("{{jobTitle}} at {{companyName}} — {{myName}}", variables());
  assert.equal(output, "Backend Engineer at Acme Corp — Ada Lovelace");
});

test("derives the recipient first name", () => {
  assert.equal(renderTemplate("Hi {{recipientFirstName}},", variables()), "Hi Priya,");
});

test("keeps 0.1.x aliases working", () => {
  const legacyBody = "Hello {{name}}, re {{job_position}} at {{company_name}}: {{job_link}}";
  const output = renderTemplate(legacyBody, variables());

  assert.equal(
    output,
    "Hello Priya Raman Iyer, re Backend Engineer at Acme Corp: https://www.linkedin.com/jobs/view/1"
  );
});

test("resolves custom fields by their key", () => {
  const vars = variables({
    customFields: [{ id: "f1", key: "noticePeriod", value: "30 days" }]
  });

  assert.equal(renderTemplate("Notice: {{noticePeriod}}", vars), "Notice: 30 days");
});

test("leaves unknown placeholders visible instead of dropping them", () => {
  assert.equal(renderTemplate("{{nope}}", variables()), "{{nope}}");
});

test("reports blank and unknown placeholders separately", () => {
  const issues = inspectTemplate("{{myResume}} {{myName}} {{typo}}", variables());

  assert.deepEqual(issues.empty, ["myResume"]);
  assert.deepEqual(issues.unknown, ["typo"]);
});

test("renders with no job selected rather than throwing", () => {
  const vars = buildTemplateVariables({
    profile: createEmptyProfile(),
    job: null,
    recipientName: "Sam"
  });

  assert.equal(renderTemplate("Hi {{recipientFirstName}}, re {{jobTitle}}", vars), "Hi Sam, re ");
});
