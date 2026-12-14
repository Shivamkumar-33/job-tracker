export {
  priorities,
  sources,
  statuses,
} from "../../../shared/applicationChoices.mjs";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function dateLabel(value) {
  if (!value) return "—";

  const date = new Date(`${value}T00:00:00Z`);

  return Number.isNaN(date.getTime())
    ? "—"
    : dateFormatter.format(date);
}