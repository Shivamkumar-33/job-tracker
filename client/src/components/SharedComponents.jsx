import { ArrowUpRight, Plus } from "lucide-react";
import { Link } from "react-router";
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

export function ApplicationList({ rows }) {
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

      {rows.map(({ id, company, role, status, applied_date }) => {
        const applicationPath = `/applications/${id}`;

        return (
          <article className="application-row" key={id}>
            <div>
              <Link className="strong-link" to={applicationPath}>
                {company}
              </Link>
              <p>{role}</p>
            </div>

            <StatusBadge status={status} />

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