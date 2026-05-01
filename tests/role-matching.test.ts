import test from "node:test";
import assert from "node:assert/strict";
import { titleMatchesAnyRole } from "../lib/jobs/roles.ts";

test("role matcher supports SDE/SWE variants", () => {
  assert.equal(titleMatchesAnyRole("Software Engineer II", ["sde"]), true);
  assert.equal(titleMatchesAnyRole("SDE 1 - Backend", ["sde"]), true);
});

test("role matcher supports backend", () => {
  assert.equal(titleMatchesAnyRole("Backend Developer", ["backend"]), true);
});

test("role matcher filters unrelated titles", () => {
  assert.equal(titleMatchesAnyRole("Sales Manager", ["backend", "sde"]), false);
});

