import { useState } from "react";
import { ArrowUpRight, LayoutDashboard, Plus, Search } from "lucide-react";
import { Link } from "react-router";
import { statuses } from "../utils/data.js";
import { StatusBadge } from "./ui.jsx";

const samples = [
  ["Notion", "Product Designer", "Interview"],
  ["Google", "Frontend Engineer", "Applied"],
  ["Spotify", "UX Researcher", "Saved"],
  ["Figma", "Design Engineer", "Offered"],
  ["Microsoft", "Product Manager", "Rejected"],
];

function Rows({ rows }) {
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

function Stats() {
  return (
    <dl className="rw-stats">
      {statuses.map((status) => (
        <div key={status}>
          <dt>{status}</dt>
          <dd>{samples.filter((row) => row[2] === status).length}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DashboardPreview() {
  const [query, setQuery] = useState("");
  const rows = samples.filter(([company]) =>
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
            Applications <small>{samples.length}</small>
          </h2>
          <Link className="rw-mini" to="/register">
            <Plus size={14} /> Add application
          </Link>
        </div>
        <Stats />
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
        <Rows rows={rows} />
        {!rows.length && <p role="status">No matching companies.</p>}
      </div>
    </figure>
  );
}

export function FeaturePreview({ type }) {
  const [company, role, status] = samples[0];
  let content;
  switch (type) {
    case "Application management":
      content = <Rows rows={samples.slice(0, 3)} />;
      break;
    case "Progress overview":
      content = (
        <>
          <strong className="rw-total">
            {samples.length} <small>applications</small>
          </strong>
          <div className="rw-bar" aria-hidden="true">
            {statuses.map((status) => (
              <i key={status} />
            ))}
          </div>
          <Stats />
        </>
      );
      break;
    case "Application notes":
      content = (
        <>
          <Rows rows={[samples[0]]} />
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
          <Rows rows={[samples[0]]} />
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
