import { Plus } from "lucide-react";
import { Link } from "react-router";
import ApplicationActions from "./ApplicationActions.jsx";
import ApplicationFavoriteButton from "./ApplicationFavoriteButton.jsx";
import { formatApplicationDate } from "../utils/formatApplicationDate.js";
import { APPLICATION_STATUSES } from "../../../shared/applicationChoices.mjs";

export function Brand() {
  return (
    <Link className="brand" to="/">
      <img src="/roleward-mark.svg" width="36" height="36" alt="" />
      <span>Roleward</span>
    </Link>
  );
}

export function ErrorMessage({ message }) {
  if (!message) return null;

  return (
    <p className="error" role="alert">
      {message}
    </p>
  );
}

export function ResourceState({ resource, children }) {
  const { isLoading, error, data, reload } = resource;

  if (isLoading) {
    return (
      <div className="panel resource-loading" role="status">
        <span>Loading…</span>
        <span className="skeleton-lines" aria-hidden="true"><i /><i /></span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="panel">
        <ErrorMessage message={error} />
        <button type="button" onClick={reload}>
          Try again
        </button>
      </div>
    );
  }

  return children(data);
}

export function PageHeading({ title, description, action }) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </header>
  );
}

export function AddApplicationLink() {
  return (
    <Link className="button primary" to="/applications/new">
      <Plus size={17} aria-hidden="true" />
      Add application
    </Link>
  );
}

export function StatusBadge({ status }) {
  return (
    <span className={`badge ${status.toLowerCase()}`}>
      {status === "Offered" ? "Offer" : status}
    </span>
  );
}

export function ApplicationStatusSelect({ application, onMove, disabled }) {
  return (
    <select
      className="application-status"
      aria-label={`Status for ${application.role} at ${application.company}`}
      value={application.status}
      disabled={disabled}
      onChange={(event) => onMove(application, event.target.value)}
    >
      {APPLICATION_STATUSES.map((status) => (
        <option key={status} value={status}>{status === "Offered" ? "Offer" : status}</option>
      ))}
    </select>
  );
}

export function ApplicationList({ rows, onMove, disabled, onDelete, onFavorite }) {
  return (
    <div className="application-list">
      <div
        className="application-row application-columns"
        aria-hidden="true"
      >
        <span>Company and role</span>
        <span>Status</span>
        <span>Applied</span>
      </div>

      {rows.map((application) => {
        const { id, company, role, applied_date } = application;
        const applicationPath = `/applications/${id}`;

        return (
          <article className="application-row" key={id}>
            <div>
              <Link className="strong-link" to={applicationPath}>
                {company}
              </Link>
              <p>{role}</p>
            </div>

            <ApplicationStatusSelect application={application} onMove={onMove} disabled={disabled} />

            <span className="muted app-date">
              {formatApplicationDate(applied_date)}
            </span>

            <div className="application-row-actions">
              <ApplicationFavoriteButton application={application} disabled={disabled} onToggle={onFavorite} />
              <ApplicationActions application={application} disabled={disabled} onDelete={onDelete} />
            </div>
          </article>
        );
      })}
    </div>
  );
}
