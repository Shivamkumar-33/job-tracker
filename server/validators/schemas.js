import { z } from "zod";
import {
  APPLICATION_JOB_TYPES,
  APPLICATION_PRIORITIES,
  APPLICATION_SOURCES,
  APPLICATION_STATUSES,
  APPLICATION_WORK_MODES,
} from "../../shared/applicationChoices.mjs";

const status = z.enum(APPLICATION_STATUSES);
const jobType = z.enum(APPLICATION_JOB_TYPES);
const databaseText = z.string().refine(
  (value) => !value.includes("\0"),
  "Remove invalid text characters.",
);
const appliedDate = z.iso.date().refine(
  (date) => date >= "0001-01-01",
  "Enter a valid applied date.",
);

const requiredText = (label, maxLength) =>
  databaseText.trim().min(1, `Enter ${label}.`).max(maxLength);

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

const password = z
  .string()
  .min(8, "Use at least 8 characters for your password.")
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Use at most 72 bytes for your password.",
  );

export const APPLICATION_ID_PARAMS_SCHEMA = z.object({ id: z.uuid() });
export const APPLICATION_STATUS_SCHEMA = z.strictObject({
  status,
  applied_date: appliedDate.optional(),
});
export const APPLICATION_FAVORITE_SCHEMA = z.strictObject({
  is_favorite: z.boolean(),
});

export const CREDENTIALS_SCHEMA = z.strictObject({
  email,
  password,
});

export const REGISTRATION_SCHEMA = CREDENTIALS_SCHEMA
  .extend({
    firstName: requiredText("your first name", 120).optional(),
    lastName: requiredText("your last name", 120).optional(),
  })
  .refine(
    ({ firstName, lastName }) => Boolean(firstName) === Boolean(lastName),
    {
      message: "Enter both your first and last name.",
    },
  )
  .refine(
    ({ firstName, lastName }) =>
      !firstName || !lastName || firstName.length + lastName.length + 1 <= 120,
    {
      message: "Use at most 120 characters for your full name.",
    },
  );

export const APPLICATION_BODY_SCHEMA = z
  .strictObject({
    company: requiredText("a company", 160),
    role: requiredText("a role", 160),
    status,
    applied_date: appliedDate.nullish(),
    notes: requiredText("notes", 4000),
    job_url: databaseText.pipe(z.url({ protocol: /^https?$/ }).max(2048)).nullish(),
    source: z.enum(APPLICATION_SOURCES).nullish(),
    location: databaseText.trim().max(200).nullish().transform((value) => value || null),
    job_type: jobType.nullish(),
    work_mode: z.enum(APPLICATION_WORK_MODES).nullish(),
    priority: z.enum(APPLICATION_PRIORITIES).nullish(),
  })
  .refine((input) => input.status === "Saved" || Boolean(input.applied_date), {
    message: "Enter the applied date.",
    path: ["applied_date"],
  });

export const APPLICATION_LIST_QUERY_SCHEMA = z.strictObject({
  page: z.coerce.number().int().min(1).max(100_000_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(25),
  search: databaseText.trim().max(160).optional(),
  status: status.optional(),
  job_type: jobType.optional(),
  favorites: z.enum(["true", "false"]).optional().transform((value) => value === "true"),
  sort: z.enum(["newest", "oldest"]).default("newest"),
});

export const APPLICATION_STATS_QUERY_SCHEMA = z.object({
  asOf: z.iso.date().refine((date) => date >= "1000-01-01").optional(),
});
