import assert from "node:assert/strict";
import test from "node:test";
import { canonicalProfileUrl } from "../src/shared/utils";

test("canonicalProfileUrl collapses the shapes LinkedIn hands out", () => {
  const expected = "https://www.linkedin.com/in/priya-raman";

  for (const input of [
    "https://www.linkedin.com/in/priya-raman",
    "https://www.linkedin.com/in/priya-raman/",
    "https://www.linkedin.com/in/Priya-Raman",
    "/in/priya-raman",
    "/in/priya-raman/?miniProfileUrn=urn%3Ali%3A123",
    "https://in.linkedin.com/in/priya-raman?trk=public_profile"
  ]) {
    assert.equal(canonicalProfileUrl(input), expected, input);
  }
});

test("canonicalProfileUrl rejects anything that is not a profile link", () => {
  for (const input of ["", "   ", "https://www.linkedin.com/jobs/view/1", "/company/acme"]) {
    assert.equal(canonicalProfileUrl(input), "");
  }
});

test("canonicalProfileUrl decodes percent-encoded slugs", () => {
  assert.equal(
    canonicalProfileUrl("/in/jos%C3%A9-garcia"),
    "https://www.linkedin.com/in/josé-garcia"
  );
});
