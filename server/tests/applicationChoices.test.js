import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { APPLICATION_PRIORITIES, APPLICATION_SOURCES, APPLICATION_STATUSES } from "../../shared/applicationChoices.mjs";
import { APPLICATION_BODY_SCHEMA, APPLICATION_LIST_QUERY_SCHEMA } from "../validators/schemas.js";

const INITIAL_SCHEMA_SQL = readFileSync(
  new URL("../database/migrations/001_private_schema.sql", import.meta.url),
  "utf8",
);

const fields = [
  ["status", APPLICATION_STATUSES, APPLICATION_BODY_SCHEMA.shape.status],
  ["source", APPLICATION_SOURCES, APPLICATION_BODY_SCHEMA.shape.source.unwrap().unwrap()],
  ["priority", APPLICATION_PRIORITIES, APPLICATION_BODY_SCHEMA.shape.priority.unwrap().unwrap()],
];

function getDatabaseChoices(field) {
  const pattern = new RegExp(
    `CHECK\\s*\\(\\s*${field}\\s+IN\\s*\\(([^)]*)\\)\\s*\\)`,
    "i",
  );

  const constraint = INITIAL_SCHEMA_SQL.match(pattern);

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