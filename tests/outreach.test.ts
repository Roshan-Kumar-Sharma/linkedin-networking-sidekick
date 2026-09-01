import assert from "node:assert/strict";
import test from "node:test";
import { installChromeStub } from "./helpers";

const base = {
  personName: "Priya Raman",
  profileUrl: "https://www.linkedin.com/in/priya-raman",
  companyName: "Acme Corp",
  jobId: "job_1",
  jobTitle: "Backend Engineer",
  templateId: "tpl_1"
} as const;

async function freshStorage() {
  installChromeStub();
  const storage = await import("../src/shared/storage");
  await storage.ensureInitialized();
  return storage;
}

test("copying a connection note logs the person as invited", async () => {
  const storage = await freshStorage();
  const state = await storage.logOutreach({ ...base, templateCategory: "connection-note" });

  assert.equal(state.outreach.length, 1);

  const record = state.outreach[0]!;
  assert.equal(record.personName, "Priya Raman");
  assert.equal(record.stage, "invited");
  assert.ok(record.invitedAt);
  assert.equal(record.messagedAt, null);
  assert.equal(record.touchCount, 1);
  assert.equal(record.companyName, "Acme Corp");
  assert.equal(record.jobId, "job_1");
});

test("copying any other template logs the person as messaged", async () => {
  const storage = await freshStorage();
  const state = await storage.logOutreach({ ...base, templateCategory: "referral" });

  assert.equal(state.outreach[0]?.stage, "messaged");
  assert.ok(state.outreach[0]?.messagedAt);
});

test("copying twice for the same person updates one record", async () => {
  const storage = await freshStorage();

  await storage.logOutreach({ ...base, templateCategory: "connection-note" });
  const state = await storage.logOutreach({ ...base, templateCategory: "referral" });

  assert.equal(state.outreach.length, 1);

  const record = state.outreach[0]!;
  assert.equal(record.stage, "messaged", "invited advances to messaged");
  assert.equal(record.touchCount, 2);
  assert.ok(record.invitedAt, "the original invite timestamp is kept");
  assert.ok(record.messagedAt);
});

test("the same person is matched across differently shaped profile URLs", async () => {
  const storage = await freshStorage();

  await storage.logOutreach({ ...base, templateCategory: "referral" });
  const state = await storage.logOutreach({
    ...base,
    // Same person, reached from a search result rather than their own page.
    profileUrl: "/in/Priya-Raman/?miniProfileUrn=urn%3Ali%3A123",
    templateCategory: "follow-up"
  });

  assert.equal(state.outreach.length, 1);
  assert.equal(state.outreach[0]?.touchCount, 2);
});

test("people without a profile URL are matched on name and company", async () => {
  const storage = await freshStorage();

  await storage.logOutreach({ ...base, profileUrl: "", templateCategory: "referral" });
  const same = await storage.logOutreach({ ...base, profileUrl: "", templateCategory: "follow-up" });
  assert.equal(same.outreach.length, 1);

  const other = await storage.logOutreach({
    ...base,
    profileUrl: "",
    companyName: "Globex",
    templateCategory: "referral"
  });
  assert.equal(other.outreach.length, 2, "the same name at another company is a different record");
});

test("a stage set by hand is never walked back by copying again", async () => {
  const storage = await freshStorage();

  const logged = await storage.logOutreach({ ...base, templateCategory: "referral" });
  const recordId = logged.outreach[0]!.id;

  const replied = await storage.setOutreachStage(recordId, "replied");
  assert.equal(replied.outreach[0]?.stage, "replied");
  assert.ok(replied.outreach[0]?.repliedAt);

  const afterFollowUp = await storage.logOutreach({ ...base, templateCategory: "follow-up" });
  assert.equal(afterFollowUp.outreach[0]?.stage, "replied", "copying must not regress the stage");
  assert.equal(afterFollowUp.outreach[0]?.touchCount, 2);
});

test("logging never auto-advances past messaged", async () => {
  const storage = await freshStorage();
  const state = await storage.logOutreach({ ...base, templateCategory: "referral" });

  assert.equal(
    state.outreach[0]?.stage,
    "messaged",
    "acceptances and replies are the user's to record"
  );
});

test("moving a stage by hand stamps its timestamp once", async () => {
  const storage = await freshStorage();
  const logged = await storage.logOutreach({ ...base, templateCategory: "connection-note" });
  const recordId = logged.outreach[0]!.id;

  const accepted = await storage.setOutreachStage(recordId, "accepted");
  const acceptedAt = accepted.outreach[0]?.acceptedAt;
  assert.ok(acceptedAt);

  const bounced = await storage.setOutreachStage(recordId, "messaged");
  const back = await storage.setOutreachStage(bounced.outreach[0]!.id, "accepted");

  assert.equal(back.outreach[0]?.acceptedAt, acceptedAt, "the first acceptance time is kept");
});

test("a copy with no recipient name logs nothing", async () => {
  const storage = await freshStorage();
  const state = await storage.logOutreach({ ...base, personName: "   ", templateCategory: "referral" });

  assert.deepEqual(state.outreach, []);
});

test("notes, delete, and clear", async () => {
  const storage = await freshStorage();
  const logged = await storage.logOutreach({ ...base, templateCategory: "referral" });
  const recordId = logged.outreach[0]!.id;

  const noted = await storage.updateOutreachNotes(recordId, "  Referred me on the 14th.  ");
  assert.equal(noted.outreach[0]?.notes, "Referred me on the 14th.");

  await storage.logOutreach({ ...base, personName: "Sam Okafor", profileUrl: "/in/sam", templateCategory: "referral" });

  const deleted = await storage.deleteOutreachRecord(recordId);
  assert.equal(deleted.outreach.length, 1);
  assert.equal(deleted.outreach[0]?.personName, "Sam Okafor");

  const cleared = await storage.clearOutreach();
  assert.deepEqual(cleared.outreach, []);
});

test("a different person is never folded into the previous person's record", async () => {
  const storage = await freshStorage();

  // Reproduces the bug where typing over a detected name kept the detected
  // profile URL, so the second person overwrote the first.
  await storage.logOutreach({ ...base, templateCategory: "connection-note" });
  const state = await storage.logOutreach({
    ...base,
    personName: "Sam Okafor",
    profileUrl: "",
    templateCategory: "referral"
  });

  assert.equal(state.outreach.length, 2);
  assert.deepEqual(
    state.outreach.map((record) => record.personName).sort(),
    ["Priya Raman", "Sam Okafor"]
  );
});

test("findOutreachMatch is what Compose uses to warn about a duplicate", async () => {
  const storage = await freshStorage();
  const state = await storage.logOutreach({ ...base, templateCategory: "referral" });

  assert.ok(
    storage.findOutreachMatch(state.outreach, "/in/priya-raman", "Priya Raman", "Acme Corp")
  );
  assert.equal(
    storage.findOutreachMatch(state.outreach, "", "Someone Else", "Acme Corp"),
    null
  );
});

test("the outreach log survives a reload and stays newest first", async () => {
  const storage = await freshStorage();

  await storage.logOutreach({ ...base, templateCategory: "referral" });
  await storage.logOutreach({
    ...base,
    personName: "Sam Okafor",
    profileUrl: "/in/sam-okafor",
    templateCategory: "referral"
  });

  const reloaded = await storage.ensureInitialized();

  assert.equal(reloaded.outreach.length, 2);
  assert.equal(reloaded.outreach[0]?.personName, "Sam Okafor");
});
