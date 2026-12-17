const INITIAL_FIELDS = {
  company: "",
  role: "",
  status: "Saved",
  applied_date: "",
  notes: "",
  job_url: "",
  source: "",
  location: "",
  job_type: "",
  work_mode: "",
  priority: "",
};

export function applicationFields(row) {
  return Object.fromEntries(
    Object.entries(INITIAL_FIELDS).map(([field, defaultValue]) => [
      field,
      row?.[field] ?? defaultValue,
    ])
  );
}

export function applicationPayload(form) {
  return {
    ...form,
    applied_date: form.applied_date || null,
    source: form.source || null,
    job_url: form.job_url || null,
    location: form.location.trim() || null,
    job_type: form.job_type || null,
    work_mode: form.work_mode || null,
    priority: form.priority || null,
  };
}
