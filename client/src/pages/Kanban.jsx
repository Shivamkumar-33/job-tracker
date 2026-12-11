import { useState } from "react";
import { DragDropProvider, useDraggable, useDroppable } from "@dnd-kit/react";
import { GripVertical } from "lucide-react";
import { Link } from "react-router";
import {
  AddApplicationLink,
  EmptyState,
  ErrorMessage,
  PageHeading,
  Resource,
  StatusBadge,
} from "../components/ui.jsx";
import { api } from "../services/api.js";
import { statuses, useResource } from "../utils/data.js";

function Card({ row, move, disabled }) {
  const { ref, handleRef, isDragging } = useDraggable({ id: row.id, disabled });
  return (
    <article ref={ref} className={`board-card ${isDragging ? "dragging" : ""}`}>
      <div className="section-heading">
        <Link className="strong-link" to={`/applications/${row.id}`}>
          {row.company}
        </Link>
        <button
          className="drag-handle"
          type="button"
          ref={handleRef}
          disabled={disabled}
          aria-label={`Drag ${row.company}`}
        >
          <GripVertical size={16} />
        </button>
      </div>
      <p>{row.role}</p>
      <label>
        Move to
        <select
          aria-label={`Status for ${row.company}`}
          value={row.status}
          disabled={disabled}
          onChange={(event) => move(row, event.target.value)}
        >
          {statuses.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </label>
    </article>
  );
}

function Column({ status, rows, move, disabled }) {
  const { ref, isDropTarget } = useDroppable({ id: status, disabled });
  return (
    <section
      ref={ref}
      className={`board-column ${isDropTarget ? "drop-target" : ""}`}
    >
      <h2>
        <StatusBadge status={status} />
        <span>{rows.length}</span>
      </h2>
      {rows.length ? (
        rows.map((row) => (
          <Card key={row.id} row={row} move={move} disabled={disabled} />
        ))
      ) : (
        <EmptyState>No applications</EmptyState>
      )}
    </section>
  );
}

export default function Kanban() {
  const applications = useResource("/applications");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(null);
  const [date, setDate] = useState("");

  async function move(row, status, applied_date) {
    if (!row || !statuses.includes(status) || status === row.status || busy)
      return;
    setError("");
    setNotice("");
    if (!row.applied_date && status !== "Saved" && !applied_date) {
      setDate("");
      setPending({ row, status });
      return;
    }
    setBusy(true);
    try {
      await api(`/applications/${row.id}`, {
        method: "PUT",
        data: applied_date ? { status, applied_date } : { status },
      });
      setPending(null);
      setNotice(`${row.company} moved to ${status}.`);
      applications.reload();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading
        title="Kanban Board"
        description="Drag a card between columns or use its status menu."
        action={<AddApplicationLink />}
      />
      <ErrorMessage message={error} />
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {busy && <p role="status">Saving status…</p>}
      {pending && (
        <form
          className="panel actions"
          onSubmit={(event) => {
            event.preventDefault();
            move(pending.row, pending.status, date);
          }}
        >
          <label>
            Applied date for {pending.row.company}
            <input
              type="date"
              required
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <button className="primary" disabled={busy}>
            Move to {pending.status}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setPending(null)}
          >
            Cancel
          </button>
        </form>
      )}
      <Resource resource={applications}>
        {(rows) => (
          <DragDropProvider
            onDragEnd={({ canceled, operation }) => {
              if (!canceled && operation.target)
                move(
                  rows.find((row) => row.id === operation.source?.id),
                  operation.target.id,
                );
            }}
          >
            <div className="board">
              {statuses.map((status) => (
                <Column
                  key={status}
                  status={status}
                  rows={rows.filter((row) => row.status === status)}
                  move={move}
                  disabled={busy || Boolean(pending)}
                />
              ))}
            </div>
          </DragDropProvider>
        )}
      </Resource>
    </>
  );
}
