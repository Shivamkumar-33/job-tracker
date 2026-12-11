import { Link } from "react-router";
import { CalendarDays, MessagesSquare } from "lucide-react";
import {
  AddApplicationLink,
  ApplicationList,
  EmptyState,
  PageHeading,
  Resource,
  StatusBadge,
} from "../components/ui.jsx";
import { WeeklyChart } from "../components/Charts.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import {
  dateTimeLabel,
  statuses,
  timeZone,
  useResource,
} from "../utils/data.js";

export default function Dashboard() {
  const { user } = useAuth();
  const resource = useResource(
    `/applications/stats?timeZone=${encodeURIComponent(timeZone)}`,
  );
  return (
    <>
      <PageHeading
        title={`Welcome, ${user.name.split(/\s+/)[0]}`}
        description="Your job search at a glance."
        action={<AddApplicationLink />}
      />
      <Resource resource={resource}>
        {(stats) => (
          <div className="stack">
            <section className="stats-grid" aria-label="Application counts">
              <Link className="panel statistic" to="/applications">
                <span>Total applications</span>
                <strong>{stats.total}</strong>
              </Link>
              {statuses.map((status) => (
                <Link
                  className="panel statistic"
                  key={status}
                  to={`/applications?status=${status}`}
                >
                  <StatusBadge status={status} />
                  <strong>{stats.counts[status]}</strong>
                </Link>
              ))}
            </section>
            <div className="section-grid wide-first">
              <section className="panel">
                <h2>Weekly activity</h2>
                <WeeklyChart weeks={stats.weekly} />
              </section>
              <div className="stack">
                <section className="panel">
                  <div className="section-heading">
                    <h2>
                      <CalendarDays size={17} /> Upcoming interviews
                    </h2>
                    <Link to="/interviews">View calendar</Link>
                  </div>
                  {stats.upcoming.length ? (
                    <ul className="compact-list">
                      {stats.upcoming.map((item) => (
                        <li key={item.id}>
                          <strong>{item.title}</strong>
                          <span>
                            {item.company} · {dateTimeLabel(item.scheduled_at)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState>No upcoming interviews.</EmptyState>
                  )}
                </section>
                <section className="panel">
                  <div className="section-heading">
                    <h2>
                      <MessagesSquare size={17} /> Needs follow-up
                    </h2>
                    <Link to="/follow-ups">View follow-ups</Link>
                  </div>
                  {stats.follow_ups.length ? (
                    <ul className="compact-list">
                      {stats.follow_ups.map((item) => (
                        <li key={item.application_id}>
                          <Link to={`/applications/${item.application_id}`}>
                            {item.company}
                          </Link>
                          <span>{item.role}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState>
                      You’re caught up on follow-up suggestions.
                    </EmptyState>
                  )}
                </section>
              </div>
            </div>
            <section className="panel">
              <div className="section-heading">
                <h2>Recent applications</h2>
                <Link to="/applications">View all</Link>
              </div>
              {stats.recent.length ? (
                <ApplicationList rows={stats.recent} />
              ) : (
                <EmptyState>
                  Add an application to start tracking your search.
                </EmptyState>
              )}
            </section>
          </div>
        )}
      </Resource>
    </>
  );
}
