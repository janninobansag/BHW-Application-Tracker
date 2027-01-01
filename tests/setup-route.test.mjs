import test from "node:test";
import assert from "node:assert/strict";
import { setupRedirect } from "../Services/setup-route.ts";

test("login redirects to setup only when setup is incomplete", () => {
  assert.equal(setupRedirect("incomplete", "login"), "/setup");
  assert.equal(setupRedirect("complete", "login"), null);
});

test("setup redirects to login only when setup is complete", () => {
  assert.equal(setupRedirect("complete", "setup"), "/login");
  assert.equal(setupRedirect("incomplete", "setup"), null);
});

test("unavailable service never redirects", () => {
  assert.equal(setupRedirect("unavailable", "login"), null);
  assert.equal(setupRedirect("unavailable", "setup"), null);
});
