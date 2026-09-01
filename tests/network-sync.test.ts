import assert from "node:assert/strict";
import test from "node:test";
import { installChromeStub } from "./helpers";
import type { NetworkSnapshot } from "../src/shared/types";

const priya = {
  personName: "Priya Raman",
  profileUrl: "https://www.linkedin.com/in/priya-raman",
  companyName: "Acme Corp",
  jobId: "job_1",
  jobTitle: "Backend Engineer",
  templateId: "tpl_1"
} as const;

const sam = {
  ...priya,
  personName: "Sam Okafor",
  profileUrl: "https://www.linkedin.com/in/sam-okafor"
} as const;

function snapshot(
  kind: NetworkSnapshot["kind"],
  people: { name: string; profileUrl: string }[]
): NetworkSnapshot {
  return { kind, people, capturedAt: new Date().toISOString() };
}

async function freshStorage() {
  installChromeStub();
  const storage = await import("../src/shared/storage");
  await storage.ensureInitialized();
  return storage;
}

test("someone invited who now appears in connections is marked accepted", async () => {
  const storage = await freshStorage();
  await storage.logOutreach({ ...priya, templateCategory: "connection-note" });

  const state = await storage.reconcileNetworkSnapshot(
    snapshot("connections", [{ name: "Priya Raman", profileUrl: "/in/priya-raman" }])
  );

  const record = state.outreach[0]!;
  assert.equal(record.stage, "accepted");
  assert.ok(record.acceptedAt);
  assert.equal(record.acceptedAutomatically, true);
  assert.deepEqual(state.networkSync.lastResult?.newlyAccepted, ["Priya Raman"]);
});

test("absence from a snapshot never changes anybody", async () => {
  const storage = await freshStorage();
  await storage.logOutreach({ ...priya, templateCategory: "connection-note" });
  await storage.logOutreach({ ...sam, templateCategory: "connection-note" });

  // Both pages paginate, so a snapshot is always a partial view. Sam missing
  // from this page must not imply he withdrew, expired, or declined.
  const state = await storage.reconcileNetworkSnapshot(
    snapshot("connections", [{ name: "Priya Raman", profileUrl: "/in/priya-raman" }])
  );

  const samRecord = state.outreach.find((record) => record.personName === "Sam Okafor")!;
  assert.equal(samRecord.stage, "invited", "an unseen person is untouched");
  assert.equal(samRecord.acceptedAutomatically, false);
});

test("a snapshot only ever moves people forward from invited", async () => {
  const storage = await freshStorage();
  const logged = await storage.logOutreach({ ...priya, templateCategory: "referral" });
  assert.equal(logged.outreach[0]?.stage, "messaged");

  const state = await storage.reconcileNetworkSnapshot(
    snapshot("connections", [{ name: "Priya Raman", profileUrl: "/in/priya-raman" }])
  );

  assert.equal(state.outreach[0]?.stage, "messaged", "already past accepted, so unchanged");
  assert.deepEqual(state.networkSync.lastResult?.newlyAccepted, []);
  assert.equal(state.networkSync.lastResult?.matched, 1, "still counted as matched");
});

test("a hand-set replied stage is not undone by a connections snapshot", async () => {
  const storage = await freshStorage();
  const logged = await storage.logOutreach({ ...priya, templateCategory: "connection-note" });
  await storage.setOutreachStage(logged.outreach[0]!.id, "replied");

  const state = await storage.reconcileNetworkSnapshot(
    snapshot("connections", [{ name: "Priya Raman", profileUrl: "/in/priya-raman" }])
  );

  assert.equal(state.outreach[0]?.stage, "replied");
});

test("a sent-invitations snapshot only timestamps, it never changes a stage", async () => {
  const storage = await freshStorage();
  await storage.logOutreach({ ...priya, templateCategory: "connection-note" });

  const state = await storage.reconcileNetworkSnapshot(
    snapshot("sent-invitations", [{ name: "Priya Raman", profileUrl: "/in/priya-raman" }])
  );

  const record = state.outreach[0]!;
  assert.equal(record.stage, "invited", "still pending is not news");
  assert.ok(record.invitePendingSeenAt);
  assert.equal(state.networkSync.lastInvitationsSyncAt, record.invitePendingSeenAt);
});

test("people not in the outreach log are ignored", async () => {
  const storage = await freshStorage();
  await storage.logOutreach({ ...priya, templateCategory: "connection-note" });

  const state = await storage.reconcileNetworkSnapshot(
    snapshot("connections", [
      { name: "Someone Unrelated", profileUrl: "/in/someone-unrelated" },
      { name: "Another Person", profileUrl: "/in/another-person" }
    ])
  );

  assert.equal(state.outreach.length, 1, "a snapshot never adds people to the log");
  assert.equal(state.outreach[0]?.stage, "invited");
  assert.equal(state.networkSync.lastResult?.seen, 2);
  assert.equal(state.networkSync.lastResult?.matched, 0);
});

test("records without a profile URL cannot be matched by a snapshot", async () => {
  const storage = await freshStorage();
  await storage.logOutreach({ ...priya, profileUrl: "", templateCategory: "connection-note" });

  const state = await storage.reconcileNetworkSnapshot(
    snapshot("connections", [{ name: "Priya Raman", profileUrl: "/in/priya-raman" }])
  );

  assert.equal(
    state.outreach[0]?.stage,
    "invited",
    "name matching is too weak to auto-advance a stage on"
  );
});

test("differently shaped URLs in a snapshot still match", async () => {
  const storage = await freshStorage();
  await storage.logOutreach({ ...priya, templateCategory: "connection-note" });

  const state = await storage.reconcileNetworkSnapshot(
    snapshot("connections", [
      { name: "Priya Raman", profileUrl: "/in/Priya-Raman/?miniProfileUrn=urn%3Ali%3A9" }
    ])
  );

  assert.equal(state.outreach[0]?.stage, "accepted");
});

test("turning detection off makes snapshots a no-op", async () => {
  const storage = await freshStorage();
  await storage.logOutreach({ ...priya, templateCategory: "connection-note" });
  await storage.setDetectAcceptances(false);

  const state = await storage.reconcileNetworkSnapshot(
    snapshot("connections", [{ name: "Priya Raman", profileUrl: "/in/priya-raman" }])
  );

  assert.equal(state.outreach[0]?.stage, "invited");
  assert.equal(state.networkSync.lastResult, null);
});

test("reconciling the same snapshot twice accepts once", async () => {
  const storage = await freshStorage();
  await storage.logOutreach({ ...priya, templateCategory: "connection-note" });

  const first = await storage.reconcileNetworkSnapshot(
    snapshot("connections", [{ name: "Priya Raman", profileUrl: "/in/priya-raman" }])
  );
  const acceptedAt = first.outreach[0]!.acceptedAt;

  const second = await storage.reconcileNetworkSnapshot(
    snapshot("connections", [{ name: "Priya Raman", profileUrl: "/in/priya-raman" }])
  );

  assert.equal(second.outreach[0]?.acceptedAt, acceptedAt, "the acceptance time is not rewritten");
  assert.deepEqual(second.networkSync.lastResult?.newlyAccepted, []);
});

test("countReadyToMessage is what the toolbar badge shows", async () => {
  const storage = await freshStorage();
  await storage.logOutreach({ ...priya, templateCategory: "connection-note" });
  await storage.logOutreach({ ...sam, templateCategory: "connection-note" });

  const accepted = await storage.reconcileNetworkSnapshot(
    snapshot("connections", [
      { name: "Priya Raman", profileUrl: "/in/priya-raman" },
      { name: "Sam Okafor", profileUrl: "/in/sam-okafor" }
    ])
  );
  assert.equal(storage.countReadyToMessage(accepted), 2);

  // Messaging one of them takes them off the badge without any extra bookkeeping.
  const messaged = await storage.logOutreach({ ...priya, templateCategory: "referral" });
  assert.equal(storage.countReadyToMessage(messaged), 1);
});

test("a 1.1.x install gains settings and sync state with the log intact", async () => {
  installChromeStub({
    referralSidekickState: {
      schemaVersion: 3,
      profile: { fullName: "Ada Lovelace", customFields: [] },
      jobs: [],
      activeJobId: null,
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
      outreach: [
        {
          id: "out_1",
          personName: "Priya Raman",
          profileUrl: "https://www.linkedin.com/in/priya-raman",
          companyName: "Acme Corp",
          jobId: null,
          jobTitle: "Backend Engineer",
          templateId: null,
          stage: "invited",
          invitedAt: "2026-01-01T00:00:00.000Z",
          messagedAt: null,
          acceptedAt: null,
          repliedAt: null,
          lastTouchedAt: "2026-01-01T00:00:00.000Z",
          touchCount: 1,
          notes: "Met at a meetup."
        }
      ],
      onboardingCompletedAt: "2026-01-01T00:00:00.000Z"
    }
  });

  const { ensureInitialized } = await import("../src/shared/storage");
  const state = await ensureInitialized();

  assert.equal(state.schemaVersion, 4);
  assert.equal(state.settings.detectAcceptances, true, "detection defaults on");
  assert.equal(state.networkSync.lastConnectionsSyncAt, null);
  assert.equal(state.outreach.length, 1);
  assert.equal(state.outreach[0]?.notes, "Met at a meetup.");
  assert.equal(state.outreach[0]?.invitePendingSeenAt, null);
  assert.equal(state.outreach[0]?.acceptedAutomatically, false);
  assert.equal(state.profile.fullName, "Ada Lovelace");
});
