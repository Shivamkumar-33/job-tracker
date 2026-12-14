import { z } from "zod";
import {
  priorities,
  sources,
  statuses,
} from "../../shared/applicationChoices.mjs";

const id = z.uuid();
const status = z.enum(statuses);

const requiredText = (label, maxLength) =>
  z.string().trim().min(1, `Enter ${label}.`).max(maxLength);

const optionalText = (maxLength) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .nullish()
    .transform((value) => value || null);

const optionalUrl = z
  .url({ protocol: /^https?$/ })
  .max(2048)
  .nullish();

const optionalDate = z.iso.date().nullish();

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email().max(254));

const password = z
  .string()
  .min(8, "Use at least 8 characters for your password.")
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Use at most 72 bytes for your password.",
  );

export const idParams = z.object({ id });

export const login = z.strictObject({
  email,
  password,
});

export const registration = login
  .extend({
    name: requiredText("your name", 120),
    confirm_password: z.string(),
    challenge: z.string().min(1).max(2048),
    code: z.string().regex(/^\d{8}$/, "Enter a valid 8-digit code."),
  })
  .refine(
    (input) => input.password === input.confirm_password,
    {
      message: "Passwords must match.",
      path: ["confirm_password"],
    },
  );

export const application = z
  .strictObject({
    company: requiredText("a company", 160),
    role: requiredText("a role", 160),
    status,
    applied_date: optionalDate,
    notes: requiredText("notes", 4000),
    job_url: optionalUrl,
    source: z.enum(sources).nullish(),
    location: optionalText(200),
    priority: z.enum(priorities).nullish(),
  })
  .refine(
    (input) => input.status === "Saved" || Boolean(input.applied_date),
    {
      message: "Enter the applied date.",
      path: ["applied_date"],
    },
  );

export const listQuery = z.strictObject({
  page: z.coerce.number().int().min(1).max(100_000_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(25),
  search: z.string().trim().max(160).optional(),
  status: status.optional(),
  sort: z.enum(["newest", "oldest"]).default("newest"),
});