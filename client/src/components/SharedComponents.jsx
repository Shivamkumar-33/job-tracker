import { ArrowUpRight, Plus } from "lucide-react";
import { Link } from "react-router";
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
      <p className="panel" role="status">
        Loading…
      </p>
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

export function ApplicationList({ rows, onMove, disabled }) {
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
        const { id, company, role, status, applied_date } = application;
        const applicationPath = `/applications/${id}`;

        return (
          <article className="application-row" key={id}>
            <div>
              <Link className="strong-link" to={applicationPath}>
                {company}
              </Link>
              <p>{role}</p>
            </div>

            {onMove ? (
              <ApplicationStatusSelect application={application} onMove={onMove} disabled={disabled} />
            ) : <StatusBadge status={status} />}

            <span className="muted app-date">
              {formatApplicationDate(applied_date)}
            </span>

            <Link
              className="icon-link"
              aria-label={`View ${company} application`}
              to={applicationPath}
            >
              <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
          </article>
        );
      })}
    </div>
  );
}
