import { useState } from "react";
import { Link } from "react-router";
import {
  EmptyState,
  ErrorMessage,
  PageHeading,
  Resource,
} from "../components/ui.jsx";
import { dateLabel, localDate, timeZone, useResource } from "../utils/data.js";
import { api } from "../services/api.js";

export default function FollowUps() {
  const applications = useResource("/applications");
  const reminders = useResource("/follow-ups");
  const suggested = useResource(
    `/follow-ups/suggestions?timeZone=${encodeURIComponent(timeZone)}`,
  );
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function start(row = {}) {
    setForm({
      id: row.id,
      application_id: row.application_id || "",
      reminder_at: row.reminder_at || localDate(),
    });
    setError("");
  }

  async function mutate(path, method, data, message, closeForm = false) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(path, { method, data });
      if (closeForm) setForm(null);
      reminders.reload();
      suggested.reload();
      setNotice(message);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function copy(row) {
    setError("");
    setNotice("");
    try {
      await navigator.clipboard.writeText(
        `Subject: Follow-up on my ${row.role} application\n\nHello ${row.company} hiring team,\n\nI’m following up on my application for the ${row.role} position. I’m still interested in the role and would welcome any updates you can share about the hiring process.\n\nThank you for your time.\n\nBest regards`,
      );
      setNotice("Follow-up email copied.");
    } catch {
      setError(
        "Could not copy the message. Check your browser’s clipboard permission.",
      );
    }
  }

  return (
    <>
      <PageHeading
        title="Follow-ups"
        description="See where a check-in is due and schedule your next contact."
        action={
          <button className="primary" onClick={() => start()} disabled={busy}>
            Schedule follow-up
          </button>
        }
      />
      <ErrorMessage message={error} />
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      <div className="stack">
        {form && (
          <section className="panel">
            <h2>{form.id ? "Reschedule follow-up" : "Schedule follow-up"}</h2>
            <Resource resource={applications}>
              {(rows) =>
                rows.length ? (
                  <form
                    className="form-grid"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (form.id)
                        mutate(
                          `/follow-ups/${form.id}`,
                          "PUT",
                          { reminder_at: form.reminder_at },
                          "Reminder rescheduled.",
                          true,
                        );
                      else
                        mutate(
                          "/follow-ups",
                          "POST",
                          {
                            application_id: Number(form.application_id),
                            reminder_at: form.reminder_at,
                          },
                          "Reminder scheduled.",
                          true,
                        );
                    }}
                  >
                    <label>
                      Application
                      <select
                        aria-label="Application"
                        required
                        value={form.application_id}
                        disabled={Boolean(form.id) || busy}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            application_id: event.target.value,
                          })
                        }
                      >
                        <option value="">Select application</option>
                        {rows.map((row) => (
                          <option key={row.id} value={row.id}>
                            {row.company} · {row.role}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Reminder date
                      <input
                        type="date"
                        required
                        disabled={busy}
                        value={form.reminder_at}
                        onChange={(event) =>
                          setForm({ ...form, reminder_at: event.target.value })
                        }
                      />
                    </label>
                    <div className="actions full">
                      <button className="primary" disabled={busy}>
                        {busy ? "Saving…" : "Save follow-up"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setForm(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <EmptyState>
                    <Link to="/applications/new">Add an application</Link>{" "}
                    before scheduling a follow-up.
                  </EmptyState>
                )
              }
            </Resource>
          </section>
        )}
        <section className="panel">
          <h2>Suggested follow-ups</h2>
          <Resource resource={suggested}>
            {(rows) =>
              rows.length ? (
                <ul className="record-list">
                  {rows.map((row) => (
                    <li key={row.application_id}>
                      <div>
                        <Link
                          className="strong-link"
                          to={`/applications/${row.application_id}`}
                        >
                          {row.company}
                        </Link>
                        <p>
                          {row.role} · Last activity{" "}
                          {dateLabel(row.last_activity)}
                        </p>
                      </div>
                      <div className="actions">
                        <button disabled={busy} onClick={() => start(row)}>
                          Schedule
                        </button>
                        <button type="button" onClick={() => copy(row)}>
                          Copy email
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState>
                  No applications need a follow-up right now.
                </EmptyState>
              )
            }
          </Resource>
        </section>
        <section className="panel">
          <h2>Reminders</h2>
          <Resource resource={reminders}>
            {(rows) =>
              rows.length ? (
                <ul className="record-list">
                  {rows.map((row) => (
                    <li key={row.id}>
                      <div>
                        <Link
                          className="strong-link"
                          to={`/applications/${row.application_id}`}
                        >
                          {row.company}
                        </Link>
                        <p>
                          {row.role} · {dateLabel(row.reminder_at)}
                          {row.is_completed ? " · Completed" : ""}
                        </p>
                      </div>
                      <div className="actions">
                        {!row.is_completed && (
                          <>
                            <button disabled={busy} onClick={() => start(row)}>
                              Reschedule
                            </button>
                            <button
                              disabled={busy}
                              onClick={() =>
                                mutate(
                                  `/follow-ups/${row.id}`,
                                  "PUT",
                                  { is_completed: true },
                                  "Follow-up completed.",
                                )
                              }
                            >
                              Mark complete
                            </button>
                          </>
                        )}
                        <button
                          className="danger"
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm("Delete this reminder?"))
                              mutate(
                                `/follow-ups/${row.id}`,
                                "DELETE",
                                undefined,
                                "Reminder deleted.",
                              );
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState>No reminders scheduled.</EmptyState>
              )
            }
          </Resource>
        </section>
      </div>
    </>
  );
}
