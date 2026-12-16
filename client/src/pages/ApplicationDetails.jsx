import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  ErrorMessage,
  PageHeading,
  ResourceState,
  StatusBadge,
} from "../components/SharedComponents.jsx";
import { useResource } from "../hooks/useResource.js";
import { formatApplicationDate } from "../utils/formatApplicationDate.js";
import { requestApi } from "../services/apiClient.js";

export default function ApplicationDetails() {
  const { id } = useParams();

  return <ApplicationDetailsContent key={id} id={id} />;
}

function ApplicationDetailsContent({ id }) {
  const navigate = useNavigate();
  const applicationPath = `/applications/${id}`;
  const resource = useResource(applicationPath);

  const [error, setError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete({ role, company }) {
    if (isDeleting) return;

    const isDeletionConfirmed = window.confirm(
      `Delete your ${role} application at ${company}?`
    );

    if (!isDeletionConfirmed) return;

    setError("");
    setIsDeleting(true);

    try {
      await requestApi(applicationPath, { method: "DELETE" });
      navigate("/applications");
    } catch (err) {
      setError(err?.message || "Failed to delete application.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <ResourceState resource={resource}>
      {(application) => {
        const {
          company,
          role,
          status,
          applied_date,
          source,
          location,
          priority,
          job_url,
          notes,
        } = application;

        const details = [
          { label: "Status", value: <StatusBadge status={status} /> },
          { label: "Applied date", value: formatApplicationDate(applied_date) },
          { label: "Source", value: source },
          { label: "Location", value: location },
          { label: "Priority", value: priority },
        ];

        return (
          <>
            <Link className="back" to="/applications">
              ← Applications
            </Link>

            <PageHeading
              title={company}
              description={role}
              action={
                <Link
                  className="button primary"
                  to={`${applicationPath}/edit`}
                >
                  Edit application
                </Link>
              }
            />

            <div className="stack">
              <section className="panel stack">
                <h2>Application details</h2>

                <dl className="details-grid">
                  {details.map(({ label, value }) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value || "—"}</dd>
                    </div>
                  ))}
                </dl>

                {job_url && (
                  <a
                    className="strong-link"
                    href={job_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open job posting
                  </a>
                )}

                <div>
                  <h3>Notes</h3>
                  <p className="notes">{notes}</p>
                </div>

                <ErrorMessage message={error} />

                <button
                  type="button"
                  className="danger align-start"
                  disabled={isDeleting}
                  onClick={() => handleDelete(application)}
                >
                  {isDeleting ? "Deleting…" : "Delete application"}
                </button>
              </section>
            </div>
          </>
        );
      }}
    </ResourceState>
  );
}