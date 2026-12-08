import test from "node:test";
import assert from "node:assert/strict";
import { resolveIssue } from "../src/features/triage.js";
test("supported topics connect to a guide without treating urgency as legal advice", () => {
  assert.deepEqual(resolveIssue("property", "urgent"), {
    category: "property",
    guide: "property",
    referral: false,
    urgent: true,
  });
});
test("topics without a guide still support lawyer discovery", () => {
  assert.equal(resolveIssue("family", "starting").guide, null);
  assert.equal(resolveIssue("family", "starting").category, "family");
});
test("uncertain or forged categories route to human assistance", () => {
  for (const value of ["unsure", "fake", "", null])
    assert.equal(resolveIssue(value, "starting").referral, true);
});
