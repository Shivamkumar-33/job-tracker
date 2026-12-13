export { useResource } from "../hooks/useResource.js";

export const statuses = [
  "Saved",
  "Applied",
  "Interview",
  "Offered",
  "Rejected",
];
export const sources = [
  "LinkedIn",
  "Naukri",
  "Indeed",
  "Referral",
  "Company website",
  "Other",
];
export const priorities = ["Low", "Medium", "High"];

export function dateLabel(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}
