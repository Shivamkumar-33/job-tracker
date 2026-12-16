import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Search } from "lucide-react";
import {
  AddApplicationLink,
  ApplicationList,
  PageHeading,
  ResourceState,
} from "../components/SharedComponents.jsx";
import { useResource } from "../hooks/useResource.js";
import { APPLICATION_STATUSES } from "../../../shared/applicationChoices.mjs";

const STATUS_FILTERS = ["", ...APPLICATION_STATUSES.slice(1), APPLICATION_STATUSES[0]];
const FILTER_KEYS = ["search", "status", "sort", "page"];

export default function Applications() {
  const [filters, setFilters] = useSearchParams();
  const search = filters.get("search") || "";
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const apiFilters = new URLSearchParams();

  for (const key of FILTER_KEYS) {
    const value = filters.get(key);

    if (value) apiFilters.set(key, value);
  }

  const resource = useResource(
    search === debouncedSearch ? `/applications?${apiFilters}` : null,
  );
  const summary = useResource("/applications/stats");

  const selectedStatus = filters.get("status") || "";
  const sort = filters.get("sort") || "newest";

  function setFilter(key, value) {
    const next = new URLSearchParams(window.location.search);

    if (key !== "page") next.delete("page");

    if (value) {
      next.set(key, String(value));
    } else {
      next.delete(key);
    }

    setFilters(next, { replace: true });
  }

  function clearFilters() {
    setFilters({});
  }

  return (
    <>
      <PageHeading
        title="My applications"
        action={<AddApplicationLink />}
      />

      <section className="panel" aria-label="Applications">
        <ResourceState resource={summary}>
          {(stats) => (
            <div
              className="status-filters"
              role="group"
              aria-label="Application status"
            >
              {STATUS_FILTERS.map((status) => (
                <button
                  key={status}
                  type="button"
                  aria-pressed={selectedStatus === status}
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
        </ResourceState>

        <div className="filters">
          <label>
            <span>
              <Search size={15} aria-hidden="true" /> Company
            </span>

            <input
              type="search"
              maxLength={160}
              placeholder="Search by company"
              value={search}
              onChange={(event) => setFilter("search", event.target.value)}
            />
          </label>

          <label>
            Applied date
            <select
              value={sort}
              onChange={(event) => setFilter("sort", event.target.value)}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </label>

          <button
            type="button"
            onClick={clearFilters}
            disabled={!filters.size}
          >
            Clear filters
          </button>
        </div>

        <ResourceState resource={resource}>
          {({ items, hasNext, page }) => (
            <>
              {items.length > 0 ? (
                <ApplicationList rows={items} />
              ) : (
                <p className="empty">
                  {selectedStatus || search
                    ? "No applications match these filters."
                    : "No applications yet."}
                </p>
              )}

              {(page > 1 || hasNext) && (
                <nav className="actions" aria-label="Application pages">
                  <button
                    type="button"
                    disabled={page === 1}
                    onClick={() => setFilter("page", page - 1)}
                  >
                    Previous
                  </button>

                  <span>Page {page}</span>

                  <button
                    type="button"
                    disabled={!hasNext}
                    onClick={() => setFilter("page", page + 1)}
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </ResourceState>
      </section>
    </>
  );
}
