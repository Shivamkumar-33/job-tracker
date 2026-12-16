import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useFormFields } from "../hooks/useFormFields.js";
import { APPLICATION_PRIORITIES, APPLICATION_SOURCES, APPLICATION_STATUSES } from "../../../shared/applicationChoices.mjs";
import {
  applicationFields,
  applicationPayload,
} from "../utils/applicationForm.js";
import { ErrorMessage } from "./SharedComponents.jsx";

import { useAuth } from "../context/AuthContext.jsx";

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

      <label>
        Source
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
