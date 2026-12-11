import { useDeferredValue } from "react";
import { useSearchParams } from "react-router";
import { Search } from "lucide-react";
import {
  AddApplicationLink,
  ApplicationList,
  EmptyState,
  PageHeading,
  Resource,
} from "../components/ui.jsx";
import { statuses, useResource } from "../utils/data.js";

export default function Applications() {
  const [filters, setFilters] = useSearchParams();
  const deferred = useDeferredValue(filters);
  const apiFilters = new URLSearchParams();
  for (const key of ["search", "status", "sort"])
    if (deferred.get(key)) apiFilters.set(key, deferred.get(key));
  const resource = useResource(`/applications?${apiFilters}`);
  function setFilter(key, value) {
    const next = new URLSearchParams(filters);
    if (value) next.set(key, value);
    else next.delete(key);
    setFilters(next, { replace: true });
  }
  return (
    <>
      <PageHeading
        title="Applications"
        description="Find, organize, and update the roles you’re tracking."
        action={<AddApplicationLink />}
      />
      <section className="panel">
        <div className="filters">
          <label>
            <span>
              <Search size={15} /> Company
            </span>
            <input
              type="search"
              maxLength={160}
              placeholder="Search by company"
              value={filters.get("search") || ""}
              onChange={(event) => setFilter("search", event.target.value)}
            />
          </label>
          <label>
            Status
            <select
              aria-label="Status"
              value={filters.get("status") || ""}
              onChange={(event) => setFilter("status", event.target.value)}
            >
              <option value="">All statuses</option>
              {statuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>
          <label>
            Applied date
            <select
              aria-label="Applied date"
              value={filters.get("sort") || "newest"}
              onChange={(event) => setFilter("sort", event.target.value)}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </label>
          <button onClick={() => setFilters({})}>Clear filters</button>
        </div>
        <Resource resource={resource}>
          {(rows) =>
            rows.length ? (
              <ApplicationList rows={rows} />
            ) : (
              <EmptyState>No applications match these filters.</EmptyState>
            )
          }
        </Resource>
      </section>
    </>
  );
}
