import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Plus, Search } from "lucide-react";
import {
  ApplicationList,
  PageHeading,
  ResourceState,
  statusLabel,
} from "../components/SharedComponents.jsx";
import { useResource } from "../hooks/useResource.js";
import DeleteApplicationDialog from "../components/DeleteApplicationDialog.jsx";
import { APPLICATION_STATUSES } from "../../../shared/applicationChoices.mjs";

const STATUS_FILTERS = ["", ...APPLICATION_STATUSES.slice(1), APPLICATION_STATUSES[0]];
const FILTER_KEYS = ["search", "status", "sort", "page"];

export default function Applications({ showDashboard = false }) {
  const [filters, setFilters] = useSearchParams();
  const [message, setMessage] = useState("");
  const [deleteRequest, setDeleteRequest] = useState(null);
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
  const hasActiveFilters = Boolean(selectedStatus || search);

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

  function moveToPreviousPageIfLastItem(id) {
    const currentPage = resource.data;
    if (
      currentPage?.page > 1 &&
      currentPage.items.length === 1 &&
      currentPage.items[0].id === id &&
      new URLSearchParams(window.location.search).toString() === filters.toString()
    ) {
      setFilter("page", currentPage.page - 1);
    }
  }

  function handleDeleted(application) {
    moveToPreviousPageIfLastItem(application.id);
    setMessage(`Deleted your application at ${application.company}.`);
    resource.reload();
    summary.reload();
  }

  return (
    <>
      <PageHeading
        title={showDashboard ? "Dashboard" : "My applications"}
        action={
          <div className="actions">
            {showDashboard && <a className="button" href="#application-management">Manage applications</a>}
            <Link className="button primary" to="/applications/new">
              <Plus size={17} aria-hidden="true" />
              Add application
            </Link>
          </div>
        }
      />

      <section className="panel" id="application-management" tabIndex={-1} aria-label="Applications">
        <div className="tracker-heading">
          {showDashboard && <h2>My applications</h2>}
        </div>
        <ResourceState resource={summary}>
          {(stats) => (
            <div
              className={showDashboard ? "rw-stats dashboard-counts" : "status-filters"}
              role="group"
              aria-label="Application status"
            >
              {(showDashboard ? APPLICATION_STATUSES : STATUS_FILTERS).map((status) => (
                <button
                  key={status}
                  type="button"
                  aria-pressed={selectedStatus === status}
                  onClick={() => setFilter("status", showDashboard && selectedStatus === status ? "" : status)}
                >
                  {showDashboard ? status : statusLabel(status) || "All"}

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
              <Search size={15} aria-hidden="true" /> Search
            </span>

            <input
              type="search"
              maxLength={160}
              placeholder="Company or job title"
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
            disabled={!FILTER_KEYS.some((key) => filters.has(key))}
          >
            Clear filters
          </button>
        </div>

        <p className="move-message" aria-live="polite">{message}</p>
        {deleteRequest && (
          <DeleteApplicationDialog
            application={deleteRequest}
            onClose={() => setDeleteRequest(null)}
            onDeleted={handleDeleted}
          />
        )}
        <ResourceState resource={resource}>
          {({ items, hasNext, page }) => (
            <>
              {items.length > 0 ? (
                <ApplicationList showInitials={showDashboard} rows={items} onDelete={setDeleteRequest} />
              ) : (
                <div className="empty tracker-empty">
                  <h3>{page > 1 ? "No applications on this page." : hasActiveFilters
                    ? "No applications match these filters."
                    : "No applications yet."}</h3>
                  <p>{page > 1 ? "Use Previous to return to an earlier page."
                    : hasActiveFilters
                      ? "Change the search or clear your filters to see more applications."
                      : "Choose Add application to track your first role."}</p>
                </div>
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
