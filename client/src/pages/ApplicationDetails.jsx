import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import ApplicationFavoriteButton from "../components/ApplicationFavoriteButton.jsx";
import DeleteApplicationDialog from "../components/DeleteApplicationDialog.jsx";
import {
  ErrorMessage,
  PageHeading,
  ResourceState,
  StatusBadge,
} from "../components/SharedComponents.jsx";
import { useApplicationFavorite } from "../hooks/useApplicationFavorite.js";
import { useResource } from "../hooks/useResource.js";
import { formatApplicationDate } from "../utils/formatApplicationDate.js";

export default function ApplicationDetails() {
  const { id } = useParams();

  return <ApplicationDetailsContent key={id} id={id} />;
}

function ApplicationDetailsContent({ id }) {
  const navigate = useNavigate();
  const applicationPath = `/applications/${id}`;
  const resource = useResource(applicationPath);

  const [showDelete, setShowDelete] = useState(false);
  const [favoriteError, setFavoriteError] = useState("");
  const { savingFavorite, toggleFavorite } = useApplicationFavorite(
    ({ is_favorite }) => resource.updateData((application) => ({ ...application, is_favorite })),
    setFavoriteError,
  );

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
          job_type,
          work_mode,
          priority,
          job_url,
          notes,
        } = application;

        const details = [
          { label: "Status", value: <StatusBadge status={status} /> },
          { label: "Applied date", value: formatApplicationDate(applied_date) },
          {
            label: "Job posting URL",
            value: job_url && (
              <a
                className="strong-link"
                href={job_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open job posting
              </a>
            ),
          },
          { label: "Location", value: location },
          { label: "Job type", value: job_type },
          { label: "Work mode", value: work_mode },
          { label: "Application source", value: source },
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
                <div className="actions">
                  <ApplicationFavoriteButton application={application} disabled={savingFavorite} onToggle={toggleFavorite} />
                  <Link className="button primary" to={`${applicationPath}/edit`}>
                    Edit application
                  </Link>
                </div>
              }
            />

            <div className="stack">
              <section className="panel stack">
                <h2>Application details</h2>
                <ErrorMessage message={favoriteError} />

                <dl className="details-grid">
                  {details.map(({ label, value }) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value || "—"}</dd>
                    </div>
                  ))}
                </dl>

                <div>
                  <h3>Notes</h3>
                  <p className="notes">{notes}</p>
                </div>

                <button
                  type="button"
                  className="danger align-start"
                  disabled={savingFavorite}
                  onClick={() => setShowDelete(true)}
                >
                  Delete application
                </button>
              </section>
            </div>
            {showDelete && (
              <DeleteApplicationDialog
                application={application}
                onClose={() => setShowDelete(false)}
                onDeleted={() => navigate("/applications")}
              />
            )}
          </>
        );
      }}
    </ResourceState>
  );
}
