const APPLICATION_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function formatApplicationDate(value) {
  if (!value) return "—";

  const date = new Date(`${value}T00:00:00Z`);

  return Number.isNaN(date.getTime())
    ? "—"
    : APPLICATION_DATE_FORMATTER.format(date);
}