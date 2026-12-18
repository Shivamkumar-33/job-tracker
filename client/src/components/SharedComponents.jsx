import { APPLICATION_STATUSES } from "../../../shared/applicationChoices.mjs";
import { Link } from "react-router";
import ApplicationActions from "./ApplicationActions.jsx";
import { formatApplicationDate } from "../utils/formatApplicationDate.js";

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

export const STATUS_FILTERS = ["", ...APPLICATION_STATUSES.slice(1), APPLICATION_STATUSES[0]];
export const APPLICATION_SEARCH_PLACEHOLDER = "Company or job title";

export function statusLabel(status) {
  return status === "Offered" ? "Offer" : status;
}

export function StatusBadge({ status }) {
  return (
    <span className={`badge ${status.toLowerCase()}`}>
      {statusLabel(status)}
    </span>
  );
}

export function ApplicationList({ rows, onDelete, showInitials = false }) {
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
            <div className={showInitials ? "company-with-initial" : undefined}>
              {showInitials && <span className="rw-initial" aria-hidden="true">{Array.from(company)[0]?.toUpperCase()}</span>}
              <Link className="strong-link" to={applicationPath}>
                {company}
              </Link>
              <p>{role}</p>
            </div>

            <StatusBadge status={application.status} />

            <span className="muted app-date">
              {formatApplicationDate(applied_date)}
            </span>

            <div className="application-row-actions">
              <ApplicationActions application={application} onDelete={onDelete} />
            </div>
          </article>
        );
      })}
    </div>
  );
}
