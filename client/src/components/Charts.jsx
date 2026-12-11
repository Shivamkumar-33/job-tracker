import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { dateLabel } from "../utils/data.js";
import { EmptyState } from "./ui.jsx";

export function WeeklyChart({ weeks }) {
  if (!weeks.some(({ count }) => count))
    return <EmptyState>No submissions in the last eight weeks.</EmptyState>;
  return (
    <div className="chart" aria-label="Weekly application counts">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={weeks}
          margin={{ left: 0, right: 12, top: 12, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="4 4" vertical={false} />
          <XAxis
            dataKey="week"
            tickFormatter={dateLabel}
            tick={{ fontSize: 11 }}
            minTickGap={22}
          />
          <YAxis allowDecimals={false} width={27} />
          <Tooltip labelFormatter={dateLabel} />
          <Bar
            dataKey="count"
            name="Applications"
            fill="#4f46e5"
            radius={[5, 5, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Breakdown({ rows }) {
  if (!rows.some(({ count }) => count))
    return <EmptyState>No applications to chart.</EmptyState>;
  const total = rows.reduce((sum, { count }) => sum + count, 0);
  return (
    <ul className="breakdown">
      {rows.map(({ label, count }) => (
        <li key={label}>
          <span>{label}</span>
          <progress value={count} max={total} aria-label={label} />
          <strong>{count}</strong>
        </li>
      ))}
    </ul>
  );
}
