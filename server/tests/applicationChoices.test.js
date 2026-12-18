import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  APPLICATION_JOB_TYPES,
  APPLICATION_PRIORITIES,
  APPLICATION_SOURCES,
  APPLICATION_STATUSES,
  APPLICATION_WORK_MODES,
} from "../../shared/applicationChoices.mjs";
import {
  APPLICATION_BODY_SCHEMA,
  APPLICATION_FAVORITE_SCHEMA,
  APPLICATION_LIST_QUERY_SCHEMA,
} from "../validators/schemas.js";

const APPLICATION_SCHEMA_SQL = [
  "001_private_schema.sql",
  "007_application_job_details.sql",
].map((file) => readFileSync(
  new URL(`../database/migrations/${file}`, import.meta.url),
  "utf8",
)).join("\n");

const fields = [
  ["status", APPLICATION_STATUSES, APPLICATION_BODY_SCHEMA.shape.status],
  ["source", APPLICATION_SOURCES, APPLICATION_BODY_SCHEMA.shape.source.unwrap().unwrap()],
  ["priority", APPLICATION_PRIORITIES, APPLICATION_BODY_SCHEMA.shape.priority.unwrap().unwrap()],
  ["job_type", APPLICATION_JOB_TYPES, APPLICATION_BODY_SCHEMA.shape.job_type.unwrap().unwrap()],
  ["work_mode", APPLICATION_WORK_MODES, APPLICATION_BODY_SCHEMA.shape.work_mode.unwrap().unwrap()],
];

function getDatabaseChoices(field) {
  const pattern = new RegExp(
    `CHECK\\s*\\(\\s*${field}\\s+IN\\s*\\(([^)]*)\\)\\s*\\)`,
    "i",
  );

  const constraint = APPLICATION_SCHEMA_SQL.match(pattern);

  assert.ok(constraint, `Missing database constraint for ${field}`);

  return [...constraint[1].matchAll(/'([^']+)'/g)].map(
    ([, value]) => value,
  );
}

for (const [field, choices, validator] of fields) {
  test(`${field} choices match across UI, API, and database`, () => {
    const expected = [...choices].sort();
    const apiChoices = [...validator.options].sort();
    const databaseChoices = getDatabaseChoices(field).sort();

    assert.deepEqual(apiChoices, expected, `${field}: API and UI mismatch`);

    assert.deepEqual(
      databaseChoices,
      expected,
      `${field}: database and UI mismatch`,
    );
  });
}

test("status filters match application form choices", () => {
  const filterStatuses = APPLICATION_LIST_QUERY_SCHEMA.shape.status.unwrap().options;

  assert.deepEqual([...filterStatuses].sort(), [...APPLICATION_STATUSES].sort());
});

test("job type and favorites filters validate alongside sorting and pagination", () => {
  const query = APPLICATION_LIST_QUERY_SCHEMA.parse({
    job_type: "Contract",
    favorites: "true",
    status: "Saved",
    sort: "oldest",
    limit: "15",
    page: "2",
  });
  assert.deepEqual(query, {
    job_type: "Contract", favorites: true, status: "Saved", sort: "oldest", limit: 15, page: 2,
  });
  assert.equal(APPLICATION_LIST_QUERY_SCHEMA.parse({}).favorites, false);
  assert.equal(APPLICATION_LIST_QUERY_SCHEMA.parse({ favorites: "false" }).favorites, false);
  assert.equal(APPLICATION_LIST_QUERY_SCHEMA.safeParse({ favorites: "1" }).success, false);
  assert.equal(APPLICATION_LIST_QUERY_SCHEMA.safeParse({ job_type: "Unknown" }).success, false);
  assert.equal(APPLICATION_FAVORITE_SCHEMA.safeParse({ is_favorite: false }).success, true);
  assert.equal(APPLICATION_FAVORITE_SCHEMA.safeParse({ is_favorite: "false" }).success, false);
  assert.equal(APPLICATION_FAVORITE_SCHEMA.safeParse({ is_favorite: true, user_id: 1 }).success, false);
});

test("job metadata accepts omitted and cleared fields while retaining validation", () => {
  const application = {
    company: "Northstar",
    role: "Engineer",
    status: "Saved",
    notes: "Follow up",
  };
  const omitted = APPLICATION_BODY_SCHEMA.parse(application);
  assert.equal(omitted.job_type, undefined);
  assert.equal(omitted.work_mode, undefined);
  const cleared = APPLICATION_BODY_SCHEMA.parse({
    ...application,
    job_url: null,
    location: null,
    source: null,
    job_type: null,
    work_mode: null,
  });
  assert.equal(cleared.job_type, null);
  assert.equal(cleared.work_mode, null);
  assert.equal(APPLICATION_BODY_SCHEMA.parse({ ...application, applied_date: "0001-01-01" }).applied_date, "0001-01-01");

  for (const invalid of [
    { job_type: "Remote" },
    { work_mode: "Internship" },
    { job_url: "ftp://example.test" },
    { location: "A".repeat(201) },
    { source: "Unknown" },
    { notes: "" },
    { status: "Applied" },
  ]) {
    assert.equal(APPLICATION_BODY_SCHEMA.safeParse({ ...application, ...invalid }).success, false);
  }
});
