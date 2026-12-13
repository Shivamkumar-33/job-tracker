const initial = {
  company: "",
  role: "",
  status: "Saved",
  applied_date: "",
  notes: "",
  job_url: "",
  source: "",
  location: "",
  priority: "",
};

export function applicationFields(row) {
  return Object.fromEntries(
    Object.entries(initial).map(([key, value]) => [key, row?.[key] ?? value]),
  );
}

export function applicationPayload(form) {
  return {
    ...form,
    applied_date: form.applied_date || null,
    source: form.source || null,
    job_url: form.job_url || null,
    priority: form.priority || null,
  };
}
