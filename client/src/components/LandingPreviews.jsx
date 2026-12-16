import { useState } from "react";
import { ArrowUpRight, LayoutDashboard, Plus, Search } from "lucide-react";
import { Link } from "react-router";
import { APPLICATION_STATUSES } from "../../../shared/applicationChoices.mjs";
import { StatusBadge } from "./SharedComponents.jsx";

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
    <dl className="rw-stats">
      {APPLICATION_STATUSES.map((status) => (
        <div key={status}>
          <dt>{status}</dt>
          <dd>{PREVIEW_APPLICATIONS.filter((row) => row[2] === status).length}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DashboardPreview() {
  const [query, setQuery] = useState("");
  const rows = PREVIEW_APPLICATIONS.filter(([company]) =>
    company.toLowerCase().includes(query.trim().toLowerCase()),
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
            Applications <small>{PREVIEW_APPLICATIONS.length}</small>
          </h2>
          <Link className="rw-mini" to="/register">
            <Plus size={14} /> Add application
          </Link>
        </div>
        <PreviewStatusCounts />
        <label className="rw-search">
          <Search size={16} />
          <input
            aria-label="Search sample companies"
            type="search"
            placeholder="Search by company"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <PreviewApplicationRows rows={rows} />
        {!rows.length && <p role="status">No matching companies.</p>}
      </div>
    </figure>
  );
}

export function FeaturePreview({ type }) {
  const [company, role, status] = PREVIEW_APPLICATIONS[0];
  let content;
  switch (type) {
    case "Application management":
      content = <PreviewApplicationRows rows={PREVIEW_APPLICATIONS.slice(0, 3)} />;
      break;
    case "Progress overview":
      content = (
        <>
          <strong className="rw-total">
            {PREVIEW_APPLICATIONS.length} <small>applications</small>
          </strong>
          <div className="rw-bar" aria-hidden="true">
            {APPLICATION_STATUSES.map((status) => (
              <i key={status} />
            ))}
          </div>
          <PreviewStatusCounts />
        </>
      );
      break;
    case "Application notes":
      content = (
        <>
          <PreviewApplicationRows rows={[PREVIEW_APPLICATIONS[0]]} />
          <h4>Interview notes</h4>
          <p>
            Prepare a walkthrough of the onboarding redesign. Ask how the team
            measures design impact.
          </p>
        </>
      );
      break;
    case "Search and filtering":
      content = (
        <>
          <div className="rw-filter">
            <Search size={16} /> Notion <span>Status · Interview</span>
          </div>
          <PreviewApplicationRows rows={[PREVIEW_APPLICATIONS[0]]} />
        </>
      );
      break;
    default:
      content = (
        <dl className="rw-fields">
          {[
            ["Company", company],
            ["Job role", role],
            ["Application status", status],
            ["Applied date", "December 2, 2026"],
            ["Notes", "Prepare portfolio walkthrough."],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      );
  }
  return (
    <figure className="rw-demo">
      <figcaption>
        {type}
        <ArrowUpRight size={16} aria-hidden="true" />
      </figcaption>
      {content}
    </figure>
  );
}
