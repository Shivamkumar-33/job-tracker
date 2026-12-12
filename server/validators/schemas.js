import { z } from "zod";

export const statuses = [
  "Saved",
  "Applied",
  "Interview",
  "Offered",
  "Rejected",
];
const status = z.enum(statuses);
const id = z.coerce.number().int().min(1).max(2147483647);
const required = (label, length) =>
  z.string().trim().min(1, `Enter ${label}.`).max(length);
const optionalText = (length) =>
  z
    .string()
    .trim()
    .max(length)
    .nullish()
    .transform((value) => value || null);
const optionalUrl = z
  .url({ protocol: /^https?$/ })
  .max(2048)
  .nullish();
const password = z
  .string()
  .min(8, "Use at least 8 characters for your password.")
  .refine(
    (value) => Buffer.byteLength(value) <= 72,
    "Use at most 72 bytes for your password.",
  );
const optionalDate = z.iso.date().nullish();

export const idParams = z.object({ id });
export const login = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password,
});
export const registration = login
  .extend({ name: required("your name", 120), confirm_password: z.string() })
  .refine(
    (input) => input.password === input.confirm_password,
    "Passwords must match.",
  );

export const application = z
  .strictObject({
    company: required("a company", 160),
    role: required("a role", 160),
    status,
    applied_date: optionalDate,
    notes: required("notes", 4000),
    job_url: optionalUrl,
    source: z
      .enum([
        "LinkedIn",
        "Naukri",
        "Indeed",
        "Referral",
        "Company website",
        "Other",
      ])
      .nullish(),
    location: optionalText(200),
    priority: z.enum(["Low", "Medium", "High"]).nullish(),
  })
  .refine(
    (input) => input.status === "Saved" || input.applied_date,
    "Enter the applied date.",
  );

export const listQuery = z.strictObject({
  search: z.string().trim().max(160).optional(),
  status: status.optional(),
  sort: z.enum(["newest", "oldest"]).default("newest"),
});
