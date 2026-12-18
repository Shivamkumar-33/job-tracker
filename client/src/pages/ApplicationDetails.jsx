import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import DeleteApplicationDialog from "../components/DeleteApplicationDialog.jsx";
import {
  PageHeading,
  ResourceState,
  StatusBadge,
} from "../components/SharedComponents.jsx";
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
  return (
    <ResourceState resource={resource}>
      {(application) => {
        const {
          company,
          role,
          status,
          applied_date,
          notes,
        } = application;

        const details = [
          { label: "Status", value: <StatusBadge status={status} /> },
          { label: "Applied date", value: formatApplicationDate(applied_date) },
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
                  <Link className="button primary" to={`${applicationPath}/edit`}>
                    Edit application
                  </Link>
                </div>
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

                <div>
                  <h3>Notes</h3>
                  <p className="notes">{notes}</p>
                </div>

                <button
                  type="button"
                  className="danger align-start"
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
