import { useState } from "react";
import { LayoutDashboard, Search } from "lucide-react";
import { APPLICATION_SEARCH_PLACEHOLDER, STATUS_FILTERS, StatusBadge, statusLabel } from "./SharedComponents.jsx";

const PREVIEW_APPLICATIONS = [
  ["Notion", "Product Designer", "Interview"],
  ["Google", "Frontend Engineer", "Applied"],
  ["Spotify", "UX Researcher", "Saved"],
  ["Figma", "Design Engineer", "Offered"],
  ["Microsoft", "Product Manager", "Rejected"],
];

function PreviewApplicationRows({ rows }) {
  return (
    <ul className="rw-rows">
      {rows.map(([company, role, status]) => (
        <li key={company}>
          <span
            className={"rw-initial co-" + company.toLowerCase()}
            aria-hidden="true"
          >
            {company[0]}
          </span>
          <div>
            <strong>{company}</strong>
            <small>{role}</small>
          </div>
          <StatusBadge status={status} />
        </li>
      ))}
    </ul>
  );
}

function PreviewStatusCounts() {
  return (
    <dl className="rw-stats dashboard-counts">
      {STATUS_FILTERS.map((status) => (
        <div key={status}>
          <dt>{statusLabel(status) || "All"}</dt>
          <dd>{status
            ? PREVIEW_APPLICATIONS.filter((row) => row[2] === status).length
            : PREVIEW_APPLICATIONS.length}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DashboardPreview() {
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const rows = PREVIEW_APPLICATIONS.filter(([company, role]) =>
    company.toLowerCase().includes(search) || role.toLowerCase().includes(search),
  );
  return (
    <figure className="rw-dashboard">
      <figcaption>
        <span>
          <LayoutDashboard size={16} /> Workspace preview
        </span>
        <small>Sample data</small>
      </figcaption>
      <div className="rw-dashbody">
        <div className="rw-toolbar">
          <h2>
            My applications
          </h2>
        </div>
        <PreviewStatusCounts />
        <label className="rw-search">
          <Search size={16} />
          <input
            aria-label="Search sample applications"
            type="search"
            placeholder={APPLICATION_SEARCH_PLACEHOLDER}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <PreviewApplicationRows rows={rows} />
        {!rows.length && <p role="status">No matching applications.</p>}
      </div>
    </figure>
  );
}
