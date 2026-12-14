import { useState } from "react";
import { Link } from "react-router";
import { priorities, sources, statuses } from "../utils/data.js";
import { ErrorMessage } from "./ui.jsx";
import { useFormFields } from "../hooks/useFormFields.js";

import {
  applicationFields,
  applicationPayload,
} from "../utils/applicationForm.js";

export default function ApplicationForm({ row, onSave }) {
  const { form, bind } = useFormFields(() => applicationFields(row));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await onSave(applicationPayload(form));
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="panel form-grid" onSubmit={submit}>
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
        <select aria-label="Status" {...bind("status")}>
          {statuses.map((status) => (
            <option key={status}>{status}</option>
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
      <label>
        Source
        <select aria-label="Source" {...bind("source")}>
          <option value="">Select a source</option>
          {sources.map((source) => (
            <option key={source}>{source}</option>
          ))}
        </select>
      </label>
      <label>
        Priority
        <select aria-label="Priority" {...bind("priority")}>
          <option value="">Set priority</option>
          {priorities.map((priority) => (
            <option key={priority}>{priority}</option>
          ))}
        </select>
      </label>
      <label>
        Location
        <input maxLength={200} {...bind("location")} />
      </label>
      <label>
        Job URL
        <input type="url" maxLength={2048} {...bind("job_url")} />
      </label>
      <label className="full">
        Notes
        <textarea required rows={4} maxLength={4000} {...bind("notes")} />
      </label>
      <div className="full">
        <ErrorMessage message={error} />
        <div className="actions">
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : "Save application"}
          </button>
          <Link
            className="button"
            to={row ? `/applications/${row.id}` : "/applications"}
          >
            Cancel
          </Link>
        </div>
      </div>
    </form>
  );
}
