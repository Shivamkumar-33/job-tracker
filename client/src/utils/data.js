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
  return dateFormatter.format(new Date(`${value}T00:00:00Z`));
}
