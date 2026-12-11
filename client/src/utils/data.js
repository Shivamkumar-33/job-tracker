import { useEffect, useState } from "react";
import { api } from "../services/api.js";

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
export const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function useResource(path) {
  const [state, setState] = useState(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    api(path, { signal: request.signal })
      .then((data) => {
        if (!request.signal.aborted)
          setState({ data, error: "", path, revision });
      })
      .catch((error) => {
        if (!request.signal.aborted)
          setState({
            data: null,
            error: error.message,
            path,
            revision,
          });
      });
    return () => request.abort();
  }, [path, revision]);
  const current = state?.path === path && state.revision === revision;
  return {
    data: current ? state.data : null,
    loading: !current,
    error: current ? state.error : "",
    reload: () => setRevision((old) => old + 1),
  };
}

export function dateLabel(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

export function dateTimeLabel(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function localDate(value = new Date()) {
  const date = new Date(value);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function localInput(value) {
  const date = new Date(value);
  const time = [date.getHours(), date.getMinutes()]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return `${localDate(date)}T${time}`;
}
