import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  ErrorMessage,
  PageHeading,
  Resource,
  StatusBadge,
} from "../components/ui.jsx";
import { dateLabel, dateTimeLabel, useResource } from "../utils/data.js";
import { api } from "../services/api.js";

export default function ApplicationDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const row = useResource(`/applications/${id}`);
  const history = useResource(`/applications/${id}/history`);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function remove(application) {
    if (
      !window.confirm(
        `Delete your ${application.role} application at ${application.company}? Its history, interviews, and follow-ups will also be deleted.`,
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await api(`/applications/${id}`, { method: "DELETE" });
      navigate("/applications");
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Resource resource={row}>
      {(application) => (
        <>
          <Link className="back" to="/applications">
            ← Applications
          </Link>
          <PageHeading
            title={application.company}
            description={application.role}
            action={
              <Link className="button primary" to={`/applications/${id}/edit`}>
                Edit application
              </Link>
            }
          />
          <div className="section-grid">
            <section className="panel stack">
              <h2>Application details</h2>
              <dl className="details-grid">
                <div>
                  <dt>Status</dt>
                  <dd>
                    <StatusBadge status={application.status} />
                  </dd>
                </div>
                <div>
                  <dt>Applied date</dt>
                  <dd>{dateLabel(application.applied_date)}</dd>
                </div>
                <div>
                  <dt>Source</dt>
                  <dd>{application.source || "—"}</dd>
                </div>
                <div>
                  <dt>Location</dt>
                  <dd>{application.location || "—"}</dd>
                </div>
                <div>
                  <dt>Priority</dt>
                  <dd>{application.priority || "—"}</dd>
                </div>
              </dl>
              {application.job_url && (
                <a
                  className="strong-link"
                  href={application.job_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open job posting
                </a>
              )}
              <div>
                <h3>Notes</h3>
                <p className="notes">{application.notes}</p>
              </div>
              <ErrorMessage message={error} />
              <button
                className="danger align-start"
                disabled={busy}
                onClick={() => remove(application)}
              >
                {busy ? "Deleting…" : "Delete application"}
              </button>
            </section>
            <section className="panel stack">
              <h2>Status history</h2>
              <Resource resource={history}>
                {(events) => (
                  <ol className="timeline">
                    {events.map((event) => (
                      <li key={event.id}>
                        <strong>
                          {event.old_status
                            ? `${event.old_status} → ${event.new_status}`
                            : `Application created · ${event.new_status}`}
                        </strong>
                        <time dateTime={event.changed_at}>
                          {dateTimeLabel(event.changed_at)}
                        </time>
                      </li>
                    ))}
                  </ol>
                )}
              </Resource>
            </section>
          </div>
        </>
      )}
    </Resource>
  );
}
