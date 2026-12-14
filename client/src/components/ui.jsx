import { ArrowUpRight, Compass, Plus } from "lucide-react";
import { Link } from "react-router";
import { dateLabel } from "../utils/data.js";

export function Brand() {
  return (
    <Link className="brand" to="/">
      <span className="brand-icon" aria-hidden="true">
        <Compass size={23} />
      </span>
      Shortlist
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

export function Resource({ resource, children }) {
  const { loading, error, data, reload } = resource;

  if (loading) {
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
              {dateLabel(applied_date)}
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