import { useState } from "react";
import { Link } from "react-router";
import { APPLICATION_STATUSES } from "../../../shared/applicationChoices.mjs";
import { formatApplicationDate } from "../utils/formatApplicationDate.js";
import { StatusBadge } from "./SharedComponents.jsx";

const monthFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const addedDateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function ChartRow({ label, count, max }) {
  return (
    <li className="analytics-chart-row">
      <span>{label}</span>
      <span className="analytics-track" aria-hidden="true">
        <span style={{ width: `${count / max * 100}%` }} />
      </span>
      <strong>{count.toLocaleString()}</strong>
    </li>
  );
}

function StatusDistribution({ total, counts }) {
  return (
    <section className="panel analytics-panel" aria-labelledby="distribution-title">
      <h2 id="distribution-title">Status distribution</h2>
      <p>Total tracked applications <strong>{total.toLocaleString()}</strong></p>
      <ul className="analytics-chart" aria-label="Counts by current status">
        {APPLICATION_STATUSES.map((status) => (
          <ChartRow
            key={status}
            label={<StatusBadge status={status} />}
            count={counts[status] ?? 0}
            max={total || 1}
          />
        ))}
      </ul>
    </section>
  );
}

export default function ApplicationAnalytics({ stats, onRetry }) {
  const [period, setPeriod] = useState("weekly");
  const { total, counts, asOf, weekly, monthly, recent } = stats;
  const distribution = <StatusDistribution total={total} counts={counts} />;

  if (!asOf || !Array.isArray(weekly) || !Array.isArray(monthly) || !Array.isArray(recent)) {
    return (
      <div className="analytics-grid">
        {distribution}
        <section className="panel analytics-panel" aria-labelledby="analytics-status-title">
          <h2 id="analytics-status-title">Application activity</h2>
          <p role="status" className="muted">
            Weekly and monthly activity and recent applications require the updated Roleward server.
          </p>
          <button type="button" className="align-start" onClick={onRetry}>Retry analytics</button>
        </section>
      </div>
    );
  }

  const activity = period === "weekly" ? weekly : monthly;
  const activityMax = Math.max(...activity.map(({ count }) => count), 1);

  return (
    <div className="analytics-grid">
      {distribution}

      <section className="panel analytics-panel" aria-labelledby="activity-title">
        <div className="analytics-heading">
          <h2 id="activity-title">Application activity</h2>
          <div className="view-toggle" role="group" aria-label="Activity period">
            <button type="button" aria-pressed={period === "weekly"} onClick={() => setPeriod("weekly")}>
              Weekly
            </button>
            <button type="button" aria-pressed={period === "monthly"} onClick={() => setPeriod("monthly")}>
              Monthly
            </button>
          </div>
        </div>
        <p className="muted">
          Applied dates through {formatApplicationDate(asOf)} for Applied, Interview, Offer, and Rejected records.
        </p>
        <div aria-live="polite">
          {activity.some(({ count }) => count > 0) ? (
            <ul
              className="analytics-chart"
              aria-label={period === "weekly" ? "Applications by week starting Monday" : "Applications by month"}
            >
              {activity.map(({ start, count }) => (
                <ChartRow
                  key={start}
                  label={
                    <time dateTime={start}>
                      {period === "weekly"
                        ? formatApplicationDate(start)
                        : monthFormatter.format(new Date(`${start}T00:00:00Z`))}
                    </time>
                  }
                  count={count}
                  max={activityMax}
                />
              ))}
            </ul>
          ) : (
            <p className="empty">
              No applications with applied dates in the last {period === "weekly" ? "8 weeks" : "6 months"}.
            </p>
          )}
        </div>
      </section>

      <section className="panel analytics-panel analytics-recent" aria-labelledby="recent-title">
        <h2 id="recent-title">Recent applications</h2>
        {recent.length ? (
          <ul className="analytics-chart">
            {recent.map(({ id, company, role, status, created_at }) => (
              <li className="analytics-recent-row" key={id}>
                <div>
                  <Link
                    className="strong-link"
                    to={`/applications/${id}`}
                    aria-label={`${company}, ${role}, recent application`}
                  >
                    {company}
                  </Link>
                  <p>{role}</p>
                </div>
                <StatusBadge status={status} />
                <span className="muted">Added <time dateTime={created_at}>
                  {addedDateFormatter.format(new Date(created_at))}
                </time></span>
              </li>
            ))}
          </ul>
        ) : <p className="empty">No recent applications.</p>}
      </section>
    </div>
  );
}
