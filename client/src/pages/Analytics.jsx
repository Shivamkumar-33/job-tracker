import { Breakdown, WeeklyChart } from "../components/Charts.jsx";
import { PageHeading, Resource } from "../components/ui.jsx";
import { timeZone, useResource } from "../utils/data.js";

const percent = new Intl.NumberFormat(undefined, {
  style: "percent",
  maximumFractionDigits: 1,
});

export default function Analytics() {
  const resource = useResource(
    `/analytics?timeZone=${encodeURIComponent(timeZone)}`,
  );
  return (
    <>
      <PageHeading
        title="Analytics"
        description="See how your submitted applications progress over time."
      />
      <Resource resource={resource}>
        {(data) => (
          <div className="stack">
            <section
              className="stats-grid analytics-stats"
              aria-label="Search metrics"
            >
              <div className="panel statistic">
                <span>Submitted applications</span>
                <strong>{data.submitted}</strong>
              </div>
              <div className="panel statistic">
                <span>Interview conversion</span>
                <strong>{percent.format(data.interview_rate)}</strong>
              </div>
              <div className="panel statistic">
                <span>Offer conversion</span>
                <strong>{percent.format(data.offer_rate)}</strong>
              </div>
            </section>
            <section className="panel">
              <h2>Weekly activity</h2>
              <WeeklyChart weeks={data.weekly} />
            </section>
            <div className="section-grid">
              <section className="panel">
                <h2>By status</h2>
                <Breakdown
                  rows={Object.entries(data.counts).map(([label, count]) => ({
                    label,
                    count,
                  }))}
                />
              </section>
              <section className="panel">
                <h2>By source</h2>
                <Breakdown
                  rows={data.sources.map(({ source, count }) => ({
                    label: source,
                    count,
                  }))}
                />
              </section>
            </div>
          </div>
        )}
      </Resource>
    </>
  );
}
