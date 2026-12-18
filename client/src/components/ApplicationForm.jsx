import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useFormFields } from "../hooks/useFormFields.js";
import {
  APPLICATION_JOB_TYPES,
  APPLICATION_PRIORITIES,
  APPLICATION_SOURCES,
  APPLICATION_STATUSES,
  APPLICATION_WORK_MODES,
} from "../../../shared/applicationChoices.mjs";
import { ErrorMessage } from "./SharedComponents.jsx";
import { useAuth } from "../context/AuthContext.jsx";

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

function applicationFields(row) {
  return Object.fromEntries(
    Object.entries(INITIAL_FIELDS).map(([field, defaultValue]) => [
      field,
      row?.[field] ?? defaultValue,
    ]),
  );
}

function applicationPayload(form) {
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

// Keep only the interrupted form in this tab, scoped to its owner and record.
let interruptedDraft;

export default function ApplicationForm({ row, onSave }) {
  const { user } = useAuth();
  const draftKey = user.id + "/" + (row?.id || "new");
  const { form, bind } = useFormFields(() =>
    interruptedDraft?.key === draftKey
      ? interruptedDraft.form
      : applicationFields(row),
  );
  const [requestKeys] = useState(() =>
    interruptedDraft?.key === draftKey
      ? interruptedDraft.requestKeys
      : new Map(),
  );
  useEffect(() => {
    interruptedDraft = undefined;
  }, []);
  useEffect(() => {
    function remember() {
      interruptedDraft = { key: draftKey, form, requestKeys };
    }
    window.addEventListener("roleward:session-expired", remember);
    return () => window.removeEventListener("roleward:session-expired", remember);
  }, [draftKey, form, requestKeys]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const cancelPath = row
    ? `/applications/${row.id}`
    : "/applications";

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSaving) return;

    setError("");
    setIsSaving(true);

    try {
      const data = applicationPayload(form);
      let idempotencyKey;
      if (!row) {
        // Retain a separate request key for each submitted version of the draft.
        const payload = JSON.stringify(data);
        idempotencyKey = requestKeys.get(payload);
        if (!idempotencyKey) {
          idempotencyKey = window.crypto.randomUUID();
          requestKeys.set(payload, idempotencyKey);
        }
      }
      await onSave(data, idempotencyKey);
    } catch (err) {
      setError(err?.message || "Failed to save application.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="panel form-grid" onSubmit={handleSubmit}>
      <fieldset className="form-section">
        <legend>Application</legend>
        <label>
          Company
          <input required maxLength={160} {...bind("company")} />
        </label>

        <label>
          Job role
          <input required maxLength={160} {...bind("role")} />
        </label>

        <label>
          Status
          <select {...bind("status")}>
            {APPLICATION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>

        <label>
          Applied date
          <input
            type="date"
            required={form.status !== "Saved"}
            {...bind("applied_date")}
          />
        </label>

        <label className="full">
          Notes
          <textarea
            required
            rows={4}
            maxLength={4000}
            {...bind("notes")}
          />
        </label>
      </fieldset>

      <fieldset className="form-section">
        <legend>Job details (optional)</legend>
        <label>
          Job posting URL
          <input type="url" maxLength={2048} {...bind("job_url")} />
        </label>

        <label>
          Location
          <input maxLength={200} {...bind("location")} />
        </label>

        <label>
          Job type
          <select {...bind("job_type")}>
            <option value="">Select a job type</option>
            {APPLICATION_JOB_TYPES.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </label>

        <label>
          Work mode
          <select {...bind("work_mode")}>
            <option value="">Select a work mode</option>
            {APPLICATION_WORK_MODES.map((mode) => (
              <option key={mode} value={mode}>{mode}</option>
            ))}
          </select>
        </label>

        <label>
          Application source
          <select {...bind("source")}>
            <option value="">Select a source</option>
            {APPLICATION_SOURCES.map((source) => (
              <option key={source} value={source}>
                {source}
              </option>
            ))}
          </select>
        </label>

        <label>
          Priority
          <select {...bind("priority")}>
            <option value="">Set priority</option>
            {APPLICATION_PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {priority}
              </option>
            ))}
          </select>
        </label>
      </fieldset>

      <div className="full">
        <ErrorMessage message={error} />

        <div className="actions">
          <button
            type="submit"
            className="primary"
            disabled={isSaving}
          >
            {isSaving ? "Saving…" : "Save application"}
          </button>

          <Link className="button" to={cancelPath}>
            Cancel
          </Link>
        </div>
      </div>
    </form>
  );
}
