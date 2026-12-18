import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Columns3, Heart, List, Plus, Search } from "lucide-react";
import {
  ApplicationList,
  ErrorMessage,
  PageHeading,
  ResourceState,
  statusLabel,
} from "../components/SharedComponents.jsx";
import { useResource } from "../hooks/useResource.js";
import { useApplicationFavorite } from "../hooks/useApplicationFavorite.js";
import ApplicationAnalytics from "../components/ApplicationAnalytics.jsx";
import ApplicationBoard from "../components/ApplicationBoard.jsx";
import DeleteApplicationDialog from "../components/DeleteApplicationDialog.jsx";
import { requestApi } from "../services/apiClient.js";
import { APPLICATION_JOB_TYPES, APPLICATION_STATUSES } from "../../../shared/applicationChoices.mjs";

const STATUS_FILTERS = ["", ...APPLICATION_STATUSES.slice(1), APPLICATION_STATUSES[0]];
const FILTER_KEYS = ["search", "status", "job_type", "favorites", "sort", "page"];

export default function Applications({ showAnalytics = false }) {
  const [filters, setFilters] = useSearchParams();
  const board = filters.get("view") === "board";
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [dateRequest, setDateRequest] = useState(null);
  const [deleteRequest, setDeleteRequest] = useState(null);
  const dateDialog = useRef(null);
  useEffect(() => {
    if (dateRequest) dateDialog.current.showModal();
  }, [dateRequest]);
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
  const today = new Date();
  const asOf = [today.getFullYear(), today.getMonth() + 1, today.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
  const summary = useResource(showAnalytics ? `/applications/stats?asOf=${asOf}` : "/applications/stats");

  const selectedStatus = filters.get("status") || "";
  const selectedJobType = filters.get("job_type") || "";
  const favoritesOnly = filters.get("favorites") === "true";
  const sort = filters.get("sort") || "newest";
  const hasActiveFilters = Boolean(selectedStatus || search || selectedJobType || favoritesOnly);
  const ApplicationView = board ? ApplicationBoard : ApplicationList;
  const { savingFavorite, toggleFavorite } = useApplicationFavorite(handleFavoriteSaved, setError);
  const mutationPending = saving || savingFavorite;

  function setFilter(key, value) {
    const next = new URLSearchParams(window.location.search);

    if (key !== "page" && key !== "view") next.delete("page");

    if (value) {
      next.set(key, String(value));
    } else {
      next.delete(key);
    }

    setFilters(next, { replace: true });
  }

  function clearFilters() {
    setFilters(board ? { view: "board" } : {});
  }

  async function saveStatus(application, status, appliedDate) {
    setSaving(true);
    setMessage(`Saving status for ${application.company}…`);
    setError("");
    try {
      await requestApi(`/applications/${application.id}/status`, {
        method: "PATCH",
        data: { status, ...(appliedDate && { applied_date: appliedDate }) },
      });
      setMessage(`${application.company} moved to ${statusLabel(status)}.`);
      resource.reload();
      summary.reload();
    } catch (failure) {
      setMessage("");
      setError(failure.message || "Failed to update application status.");
    } finally {
      setSaving(false);
    }
  }

  function move(application, status) {
    if (mutationPending || application.status === status) return;
    if (!application.applied_date && status !== "Saved") {
      setDateRequest({ application, status });
      return;
    }
    saveStatus(application, status);
  }

  function closeDateDialog() {
    dateDialog.current.close();
    setDateRequest(null);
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

  function handleFavoriteSaved({ id, is_favorite }) {
    setMessage(is_favorite ? "Added to favorites." : "Removed from favorites.");
    if (favoritesOnly && !is_favorite) {
      moveToPreviousPageIfLastItem(id);
      resource.reload();
    } else if (new URLSearchParams(window.location.search).toString() !== filters.toString()) {
      resource.reload();
    } else {
      resource.updateData((data) => ({
        ...data,
        items: data.items.map((item) => item.id === id ? { ...item, is_favorite } : item),
      }));
    }
  }

  function handleDeleted(application) {
    moveToPreviousPageIfLastItem(application.id);
    setError("");
    setMessage(`Deleted your application at ${application.company}.`);
    resource.reload();
    summary.reload();
  }

  return (
    <>
      <PageHeading
        title={showAnalytics ? "Dashboard" : "My applications"}
        action={
          <div className="actions">
            {showAnalytics && <a className="button" href="#application-management">Manage applications</a>}
            <Link className="button primary" to="/applications/new">
              <Plus size={17} aria-hidden="true" />
              Add application
            </Link>
          </div>
        }
      />

      {showAnalytics && (
        <ResourceState resource={summary}>
          {(stats) => <ApplicationAnalytics stats={stats} onRetry={summary.reload} />}
        </ResourceState>
      )}

      <section className="panel" id="application-management" tabIndex={-1} aria-label="Applications">
        <div className="tracker-heading">
          {showAnalytics && <h2>My applications</h2>}
          <div className="view-toggle" role="group" aria-label="Application view">
            <button type="button" aria-pressed={!board} onClick={() => setFilter("view", "")}>
              <List size={16} aria-hidden="true" /> List
            </button>
            <button type="button" aria-pressed={board} onClick={() => setFilter("view", "board")}>
              <Columns3 size={16} aria-hidden="true" /> Board
            </button>
          </div>
        </div>
        {(!showAnalytics || summary.data) && <ResourceState resource={summary}>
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
                  {statusLabel(status) || "All"}

                  <span>
                    {(status ? stats.counts[status] : stats.total) ?? "—"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </ResourceState>}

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
            Job type
            <select value={selectedJobType} onChange={(event) => setFilter("job_type", event.target.value)}>
              <option value="">All job types</option>
              {APPLICATION_JOB_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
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
            aria-pressed={favoritesOnly}
            onClick={() => setFilter("favorites", favoritesOnly ? "" : "true")}
          >
            <Heart size={16} aria-hidden="true" /> Favorites
          </button>

          <button
            type="button"
            onClick={clearFilters}
            disabled={!FILTER_KEYS.some((key) => filters.has(key))}
          >
            Clear filters
          </button>
        </div>

        <p className="move-message" aria-live="polite">{message}</p>
        <ErrorMessage message={error} />
        {dateRequest && (
          <dialog ref={dateDialog} className="application-dialog" aria-labelledby="move-title" onCancel={(event) => {
            event.preventDefault();
            closeDateDialog();
          }}>
            <form onSubmit={(event) => {
              event.preventDefault();
              const date = event.currentTarget.elements.appliedDate.value;
              closeDateDialog();
              saveStatus(dateRequest.application, dateRequest.status, date);
            }}>
              <h2 id="move-title">When did you apply to {dateRequest.application.company}?</h2>
              <label>Applied date<input type="date" name="appliedDate" required /></label>
              <div className="actions">
                <button type="button" onClick={closeDateDialog}>Cancel</button>
                <button className="primary" type="submit">Save status</button>
              </div>
            </form>
          </dialog>
        )}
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
                <ApplicationView rows={items} disabled={mutationPending} onMove={move} onDelete={setDeleteRequest} onFavorite={toggleFavorite} />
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
