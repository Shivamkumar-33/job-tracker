import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Columns3, List, Search } from "lucide-react";
import {
  AddApplicationLink,
  ApplicationList,
  ErrorMessage,
  PageHeading,
  ResourceState,
} from "../components/SharedComponents.jsx";
import { useResource } from "../hooks/useResource.js";
import ApplicationBoard from "../components/ApplicationBoard.jsx";
import { requestApi } from "../services/apiClient.js";
import { APPLICATION_STATUSES } from "../../../shared/applicationChoices.mjs";

const STATUS_FILTERS = ["", ...APPLICATION_STATUSES.slice(1), APPLICATION_STATUSES[0]];
const FILTER_KEYS = ["search", "status", "sort", "page"];

export default function Applications() {
  const [filters, setFilters] = useSearchParams();
  const board = filters.get("view") === "board";
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [dateRequest, setDateRequest] = useState(null);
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
  const summary = useResource("/applications/stats");

  const selectedStatus = filters.get("status") || "";
  const sort = filters.get("sort") || "newest";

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
    setMessage("Saving status…");
    setError("");
    try {
      await requestApi(`/applications/${application.id}/status`, {
        method: "PATCH",
        data: { status, ...(appliedDate && { applied_date: appliedDate }) },
      });
      setMessage(`${application.company} moved to ${status === "Offered" ? "Offer" : status}.`);
      resource.reload();
      summary.reload();
    } catch (failure) {
      setMessage("");
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  function move(application, status) {
    if (saving || application.status === status) return;
    if (!application.applied_date && status !== "Saved") {
      setDateRequest({ application, status });
      return;
    }
    saveStatus(application, status);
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
            disabled={!FILTER_KEYS.some((key) => filters.has(key))}
          >
            Clear filters
          </button>
        </div>

        <div className="view-toggle" role="group" aria-label="Application view">
          <button type="button" aria-pressed={!board} onClick={() => setFilter("view", "")}>
            <List size={16} aria-hidden="true" /> List
          </button>
          <button type="button" aria-pressed={board} onClick={() => setFilter("view", "board")}>
            <Columns3 size={16} aria-hidden="true" /> Board
          </button>
        </div>
        <p className="move-message" aria-live="polite">{message}</p>
        <ErrorMessage message={error} />
        {dateRequest && (
          <dialog ref={dateDialog} className="date-dialog" aria-labelledby="move-title" onClose={() => setDateRequest(null)}>
            <form onSubmit={(event) => {
              event.preventDefault();
              const date = event.currentTarget.elements.appliedDate.value;
              dateDialog.current.close();
              saveStatus(dateRequest.application, dateRequest.status, date);
            }}>
              <h2 id="move-title">When did you apply to {dateRequest.application.company}?</h2>
              <label>Applied date<input type="date" name="appliedDate" required /></label>
              <div className="actions">
                <button type="button" onClick={() => dateDialog.current.close()}>Cancel</button>
                <button className="primary" type="submit">Save status</button>
              </div>
            </form>
          </dialog>
        )}
        <ResourceState resource={resource}>
          {({ items, hasNext, page }) => (
            <>
              {items.length > 0 ? (
                board ? <ApplicationBoard rows={items} disabled={saving} onMove={move} />
                  : <ApplicationList rows={items} disabled={saving} onMove={move} />
              ) : (
                <p className="empty">
                  {page > 1 ? "No applications on this page." : selectedStatus || search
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
