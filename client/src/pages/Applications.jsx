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
import { useResource } from "../hooks/useResource.js";
import { statuses } from "../utils/data.js";

const statusFilters = ["", ...statuses.slice(1), statuses[0]];

export default function Applications() {
  const [filters, setFilters] = useSearchParams();
  const deferred = useDeferredValue(filters);
  const apiFilters = new URLSearchParams();
  for (const key of ["search", "status", "sort", "page"])
    if (deferred.get(key)) apiFilters.set(key, deferred.get(key));
  const resource = useResource(`/applications?${apiFilters}`);
  const summary = useResource("/applications/stats");
  const selected = filters.get("status") || "";

  function setFilter(key, value) {
    // The browser URL can update before React renders the new filters.
    const next = new URLSearchParams(window.location.search);
    if (key !== "page") next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    setFilters(next, { replace: true });
  }
  return (
    <>
      <PageHeading title="My applications" action={<AddApplicationLink />} />

      <section className="panel applications-panel" aria-label="Applications">
        <Resource resource={summary}>
          {(stats) => (
            <div
              className="status-filters"
              role="group"
              aria-label="Application status"
            >
              {statusFilters.map((status) => (
                <button
                  key={status}
                  type="button"
                  aria-pressed={selected === status}
                  onClick={() => setFilter("status", status)}
                >
                  {status === "Offered" ? "Offer" : status || "All"}
                  <span>
                    {(status ? stats.counts[status] : stats.total) ?? "—"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Resource>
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
          <button
            type="button"
            onClick={() => setFilters({})}
            disabled={!filters.size}
          >
            Clear filters
          </button>
        </div>
        <Resource resource={resource}>
          {({ items, hasNext, page }) => (
            <>
              {items.length ? (
                <ApplicationList rows={items} />
              ) : (
                <EmptyState>
                  {selected || filters.get("search")
                    ? "No applications match these filters."
                    : "No applications yet."}
                </EmptyState>
              )}
              {(page > 1 || hasNext) && (
                <nav aria-label="Application pages" className="actions">
                  <button
                    disabled={page === 1}
                    onClick={() => setFilter("page", page - 1)}
                  >
                    Previous
                  </button>
                  <span>Page {page}</span>
                  <button
                    disabled={!hasNext}
                    onClick={() => setFilter("page", page + 1)}
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </Resource>
      </section>
    </>
  );
}
