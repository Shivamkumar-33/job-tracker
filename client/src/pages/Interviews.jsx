import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router";
import {
  EmptyState,
  ErrorMessage,
  PageHeading,
  Resource,
  StatusBadge,
} from "../components/ui.jsx";
import {
  dateTimeLabel,
  localDate,
  localInput,
  useResource,
} from "../utils/data.js";
import { api } from "../services/api.js";

const statuses = ["Scheduled", "Completed", "Cancelled"];

function Calendar({ rows }) {
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const blank = (month.getDay() + 6) % 7;
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(month);
  return (
    <section className="panel calendar">
      <div className="section-heading">
        <h2>{monthLabel}</h2>
        <div className="actions">
          <button
            aria-label="Previous month"
            onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}
          >
            <ChevronLeft size={17} />
          </button>
          <button
            aria-label="Next month"
            onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
      <div className="calendar-grid" aria-label={monthLabel}>
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
          <span className="weekday" key={day}>
            {day}
          </span>
        ))}
        {Array.from({ length: blank }, (_, index) => (
          <span key={`empty-${index}`} aria-hidden="true" />
        ))}
        {Array.from({ length: days }, (_, index) => {
          const day = index + 1;
          const date = localDate(new Date(year, monthIndex, day));
          const matches = rows.filter(
            (row) => localDate(row.scheduled_at) === date,
          );
          return (
            <div
              key={date}
              className={`calendar-date ${date === localDate() ? "today" : ""}`}
            >
              <time dateTime={date}>{day}</time>
              {matches.map((row) => (
                <a href={`#interview-${row.id}`} key={row.id} title={row.title}>
                  {row.title}
                </a>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function Interviews() {
  const applications = useResource("/applications");
  const interviews = useResource("/interviews");
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function edit(row) {
    setError("");
    setForm(
      row
        ? {
            ...row,
            scheduled_at: localInput(row.scheduled_at),
            meeting_url: row.meeting_url || "",
          }
        : {
            application_id: "",
            title: "",
            interview_round: "",
            scheduled_at: "",
            meeting_url: "",
            notes: "",
            status: "Scheduled",
          },
    );
  }

  async function mutate(path, method, data, message) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await api(path, { method, data });
      interviews.reload();
      setForm(null);
      setNotice(message);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  function save(event) {
    event.preventDefault();
    const date = new Date(form.scheduled_at);
    if (
      !Number.isFinite(date.getTime()) ||
      localInput(date) !== form.scheduled_at
    )
      return setError("Enter a valid local interview date and time.");
    const data = {
      title: form.title,
      interview_round: form.interview_round,
      scheduled_at: date.toISOString(),
      meeting_url: form.meeting_url || null,
      notes: form.notes,
      status: form.status,
    };
    if (form.id)
      mutate(`/interviews/${form.id}`, "PUT", data, "Interview updated.");
    else
      mutate(
        "/interviews",
        "POST",
        { ...data, application_id: Number(form.application_id) },
        "Interview scheduled.",
      );
  }

  const bind = (field) => ({
    value: form[field],
    onChange: (event) => setForm({ ...form, [field]: event.target.value }),
  });

  function records(rows) {
    return rows.length ? (
      <ul className="record-list">
        {rows.map((row) => (
          <li key={row.id} id={`interview-${row.id}`}>
            <div>
              <h3>{row.title}</h3>
              <p>
                <Link to={`/applications/${row.application_id}`}>
                  {row.company}
                </Link>{" "}
                · {row.interview_round} · {dateTimeLabel(row.scheduled_at)}
              </p>
              <StatusBadge status={row.status} />
              {row.meeting_url && (
                <p>
                  <a href={row.meeting_url} target="_blank" rel="noreferrer">
                    Open meeting link
                  </a>
                </p>
              )}
              {row.notes && <p className="notes">{row.notes}</p>}
            </div>
            <div className="actions">
              <button disabled={busy} onClick={() => edit(row)}>
                Edit
              </button>
              <button
                className="danger"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`Delete ${row.title}?`))
                    mutate(
                      `/interviews/${row.id}`,
                      "DELETE",
                      undefined,
                      "Interview deleted.",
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
      <EmptyState>No interviews in this section.</EmptyState>
    );
  }

  return (
    <>
      <PageHeading
        title="Interviews"
        description="Schedule interviews and see them in your local time zone."
        action={
          <button className="primary" disabled={busy} onClick={() => edit()}>
            Schedule interview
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
            <h2>{form.id ? "Edit interview" : "Schedule interview"}</h2>
            <Resource resource={applications}>
              {(rows) =>
                rows.length ? (
                  <form className="form-grid" onSubmit={save}>
                    <label>
                      Application
                      <select
                        aria-label="Application"
                        required
                        disabled={Boolean(form.id) || busy}
                        {...bind("application_id")}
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
                      Interview title
                      <input required maxLength={160} {...bind("title")} />
                    </label>
                    <label>
                      Interview round
                      <input
                        required
                        maxLength={100}
                        {...bind("interview_round")}
                      />
                    </label>
                    <label>
                      Date and time
                      <input
                        required
                        type="datetime-local"
                        {...bind("scheduled_at")}
                      />
                    </label>
                    <label>
                      Meeting URL
                      <input
                        type="url"
                        maxLength={2048}
                        {...bind("meeting_url")}
                      />
                    </label>
                    <label>
                      Status
                      <select aria-label="Status" {...bind("status")}>
                        {statuses.map((status) => (
                          <option key={status}>{status}</option>
                        ))}
                      </select>
                    </label>
                    <label className="full">
                      Notes
                      <textarea maxLength={4000} rows={3} {...bind("notes")} />
                    </label>
                    <div className="actions full">
                      <button className="primary" disabled={busy}>
                        {busy ? "Saving…" : "Save interview"}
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
                    before scheduling an interview.
                  </EmptyState>
                )
              }
            </Resource>
          </section>
        )}
        <Resource resource={interviews}>
          {(rows) => {
            const upcoming = (row) =>
              row.status === "Scheduled" &&
              Date.parse(row.scheduled_at) >= Date.now();
            return (
              <>
                <Calendar rows={rows} />
                <section className="panel">
                  <h2>Upcoming interviews</h2>
                  {records(rows.filter(upcoming))}
                </section>
                <section className="panel">
                  <h2>Previous and inactive interviews</h2>
                  {records(rows.filter((row) => !upcoming(row)).reverse())}
                </section>
              </>
            );
          }}
        </Resource>
      </div>
    </>
  );
}
