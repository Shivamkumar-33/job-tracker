import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { APPLICATION_STATUSES } from "../../shared/applicationChoices.mjs";
import { APPLICATION_BODY_SCHEMA, APPLICATION_LIST_QUERY_SCHEMA } from "../validators/schemas.js";

const sql = readFileSync(new URL("../database/migrations/001_private_schema.sql", import.meta.url), "utf8");

test("status choices match UI, API and database", () => {
  const constraint = sql.match(/CHECK\s*\(\s*status\s+IN\s*\(([^)]*)\s*\)/i);
  assert.ok(constraint);
  const databaseStatuses = [...constraint[1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
  assert.deepEqual([...databaseStatuses].sort(), [...APPLICATION_STATUSES].sort());
  assert.deepEqual(APPLICATION_BODY_SCHEMA.shape.status.options, APPLICATION_STATUSES);
  assert.deepEqual(APPLICATION_LIST_QUERY_SCHEMA.shape.status.unwrap().options, APPLICATION_STATUSES);
});

test("search, status, sorting and pagination validate", () => {
  assert.deepEqual(APPLICATION_LIST_QUERY_SCHEMA.parse({ search: "Acme", status: "Saved", sort: "oldest", limit: "15", page: "2" }), {
    search: "Acme", status: "Saved", sort: "oldest", limit: 15, page: 2,
  });
  assert.equal(APPLICATION_LIST_QUERY_SCHEMA.safeParse({ status: "Unknown" }).success, false);
  assert.equal(APPLICATION_LIST_QUERY_SCHEMA.safeParse({ page: "0" }).success, false);
});

test("required application fields and dates validate", () => {
  const application = { company: "Northstar", role: "Engineer", status: "Saved", notes: "Follow up" };
  assert.equal(APPLICATION_BODY_SCHEMA.safeParse(application).success, true);
  assert.equal(APPLICATION_BODY_SCHEMA.parse({ ...application, applied_date: "0001-01-01" }).applied_date, "0001-01-01");
  for (const invalid of [{ company: "" }, { notes: "" }, { status: "Applied" }, { applied_date: "2026-02-30" }, { user_id: 1 }]) {
    assert.equal(APPLICATION_BODY_SCHEMA.safeParse({ ...application, ...invalid }).success, false);
  }
});
