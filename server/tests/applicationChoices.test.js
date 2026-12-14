import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { priorities, sources, statuses } from "../../client/src/utils/data.js";
import { application, listQuery } from "../validators/schemas.js";

const initialSchema = readFileSync(
  new URL("../database/migrations/001_private_schema.sql", import.meta.url),
  "utf8",
);

const fields = [
  ["status", statuses, application.shape.status],
  ["source", sources, application.shape.source.unwrap().unwrap()],
  ["priority", priorities, application.shape.priority.unwrap().unwrap()],
];

function getDatabaseChoices(field) {
  const pattern = new RegExp(
    `CHECK\\s*\\(\\s*${field}\\s+IN\\s*\\(([^)]*)\\)\\s*\\)`,
    "i",
  );

  const constraint = initialSchema.match(pattern);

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
  const filterStatuses = listQuery.shape.status.unwrap().options;

  assert.deepEqual([...filterStatuses].sort(), [...statuses].sort());
});