import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { priorities, sources, statuses } from "../../client/src/utils/data.js";
import { application, listQuery } from "../validators/schemas.js";

const initialSchema = readFileSync(
  new URL("../database/migrations/001_private_schema.sql", import.meta.url),
  "utf8",
);

for (const [field, choices, validator] of [
  ["status", statuses, application.shape.status],
  ["source", sources, application.shape.source.unwrap().unwrap()],
  ["priority", priorities, application.shape.priority.unwrap().unwrap()],
]) {
  test(`application ${field} choices agree across UI, API, and initial schema`, () => {
    const constraint = initialSchema.match(
      new RegExp(`CHECK\\s*\\(\\s*${field}\\s+IN\\s*\\(([^)]*)\\)\\s*\\)`, "i"),
    );
    assert.ok(constraint, `Expected an IN constraint for ${field}`);
    const databaseChoices = [...constraint[1].matchAll(/'([^']+)'/g)].map(
      ([, value]) => value,
    );

    assert.deepEqual([...validator.options].sort(), [...choices].sort());
    assert.deepEqual(databaseChoices.sort(), [...choices].sort());
  });
}

test("status filters accept the same choices as application forms", () => {
  assert.deepEqual(
    [...listQuery.shape.status.unwrap().options].sort(),
    [...statuses].sort(),
  );
});
