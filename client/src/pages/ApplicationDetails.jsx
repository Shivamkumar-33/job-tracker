import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  ErrorMessage,
  PageHeading,
  Resource,
  StatusBadge,
} from "../components/ui.jsx";
import { useResource } from "../hooks/useResource.js";
import { dateLabel } from "../utils/data.js";
import { api } from "../services/api.js";

export default function ApplicationDetails() {
  const { id } = useParams();
  return <ApplicationDetailsContent key={id} id={id} />;
}

function ApplicationDetailsContent({ id }) {
  const navigate = useNavigate();
  const applicationPath = `/applications/${id}`;
  const resource = useResource(applicationPath);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function deleteApplication(application) {
    if (busy) return;
    if (
      !window.confirm(
        `Delete your ${application.role} application at ${application.company}?`,
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await api(applicationPath, { method: "DELETE" });
      navigate("/applications");
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Resource resource={resource}>
      {(application) => (
        <>
          <Link className="back" to="/applications">
            ← Applications
          </Link>
          <PageHeading
            title={application.company}
            description={application.role}
            action={
              <Link className="button primary" to={`${applicationPath}/edit`}>
                Edit application
              </Link>
            }
          />
          <div className="stack">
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
                onClick={() => deleteApplication(application)}
              >
                {busy ? "Deleting…" : "Delete application"}
              </button>
            </section>
          </div>
        </>
      )}
    </Resource>
  );
}
