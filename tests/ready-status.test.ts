import test from "node:test";
import assert from "node:assert/strict";
import { computeReadyStatus } from "../lib/jobs/ready-status.ts";

test("ready status returns READY when both assets exist", () => {
  assert.equal(computeReadyStatus({ hasResume: true, hasCoverLetter: true }), "READY");
});

test("ready status returns PARTIAL when one asset exists", () => {
  assert.equal(computeReadyStatus({ hasResume: true, hasCoverLetter: false }), "PARTIAL");
  assert.equal(computeReadyStatus({ hasResume: false, hasCoverLetter: true }), "PARTIAL");
});

test("ready status returns NOT_READY when no assets", () => {
  assert.equal(computeReadyStatus({ hasResume: false, hasCoverLetter: false }), "NOT_READY");
});

