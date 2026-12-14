import { useState } from "react";
import { Link } from "react-router";
import { useFormFields } from "../hooks/useFormFields.js";
import { priorities, sources, statuses } from "../utils/data.js";
import {
  applicationFields,
  applicationPayload,
} from "../utils/applicationForm.js";
import { ErrorMessage } from "./ui.jsx";

export default function ApplicationForm({ row, onSave }) {
  const { form, bind } = useFormFields(() => applicationFields(row));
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
      await onSave(applicationPayload(form));
    } catch (err) {
      setError(err?.message || "Failed to save application.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="panel form-grid" onSubmit={handleSubmit}>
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
          {statuses.map((status) => (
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

      <label>
        Source
        <select {...bind("source")}>
          <option value="">Select a source</option>
          {sources.map((source) => (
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
          {priorities.map((priority) => (
            <option key={priority} value={priority}>
              {priority}
            </option>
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
        <textarea
          required
          rows={4}
          maxLength={4000}
          {...bind("notes")}
        />
      </label>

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