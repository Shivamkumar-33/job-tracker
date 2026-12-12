import { ArrowUpRight, Compass, Plus } from "lucide-react";
import { Link } from "react-router";
import { dateLabel } from "../utils/data.js";

export function Brand() {
  return (
    <Link className="brand" to="/">
      <span className="brand-icon" aria-hidden>
        <Compass size={23} />
      </span>
      Shortlist
    </Link>
  );
}

export function ErrorMessage({ message }) {
  return (
    message && (
      <p className="error" role="alert">
        {message}
      </p>
    )
  );
}

export function Resource({ resource, children }) {
  if (resource.loading)
    return (
      <p className="panel" role="status">
        Loading…
      </p>
    );
  if (resource.error)
    return (
      <div className="panel">
        <ErrorMessage message={resource.error} />
        <button onClick={resource.reload}>Try again</button>
      </div>
    );
  return children(resource.data);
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
      <Plus size={17} /> Add application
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

export function EmptyState({ children }) {
  return <p className="empty">{children}</p>;
}

export function ApplicationList({ rows }) {
  return (
    <div className="application-list">
      <div className="application-row application-columns" aria-hidden>
        <span>Company and role</span>
        <span>Status</span>
        <span>Applied</span>
      </div>
      {rows.map((row) => {
        return (
          <article className="application-row" key={row.id}>
            <div>
              <Link className="strong-link" to={`/applications/${row.id}`}>
                {row.company}
              </Link>
              <p>{row.role}</p>
            </div>
            <StatusBadge status={row.status} />
            <span className="muted app-date">
              {dateLabel(row.applied_date)}
            </span>
            <Link
              className="icon-link"
              aria-label={`View ${row.company} application`}
              to={`/applications/${row.id}`}
            >
              <ArrowUpRight size={18} />
            </Link>
          </article>
        );
      })}
    </div>
  );
}
