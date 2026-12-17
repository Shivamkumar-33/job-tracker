import { useState } from "react";
import { Link } from "react-router";
import { APPLICATION_STATUSES } from "../../../shared/applicationChoices.mjs";
import ApplicationActions from "./ApplicationActions.jsx";
import ApplicationFavoriteButton from "./ApplicationFavoriteButton.jsx";
import { ApplicationStatusSelect, StatusBadge } from "./SharedComponents.jsx";
import { formatApplicationDate } from "../utils/formatApplicationDate.js";

export default function ApplicationBoard({ rows, onMove, disabled, onDelete, onFavorite }) {
  const [draggedId, setDraggedId] = useState(null);
  const [target, setTarget] = useState(null);
  const dragged = rows.find((row) => row.id === draggedId);

  function endDrag() {
    setDraggedId(null);
    setTarget(null);
  }

  return (
    <div className="application-board">
      {APPLICATION_STATUSES.map((status) => {
        const cards = rows.filter((row) => row.status === status);
        const canDrop = dragged && dragged.status !== status && !disabled;
        return (
          <section
            className="board-column"
            aria-label={status}
            key={status}
            data-target={canDrop && target === status ? "true" : undefined}
            onDragOver={(event) => {
              if (!canDrop) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              setTarget(status);
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setTarget(null);
            }}
            onDrop={(event) => {
              event.preventDefault();
              if (canDrop) onMove(dragged, status);
              endDrag();
            }}
          >
            <h2><StatusBadge status={status} /><span aria-label={`${cards.length} on this page`}>{cards.length}</span></h2>
            {cards.map((application) => (
              <article
                key={application.id}
                className="board-card"
                data-dragging={draggedId === application.id || undefined}
                draggable={!disabled}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", application.id);
                  setDraggedId(application.id);
                }}
                onDragEnd={endDrag}
              >
                <div className="board-card-heading">
                  <Link className="strong-link" to={`/applications/${application.id}`}>{application.company}</Link>
                  <ApplicationActions application={application} disabled={disabled} onDelete={onDelete} />
                </div>
                <p>{application.role}</p>
                <div className="board-card-controls">
                  {application.applied_date && (
                    <span className="muted app-date">{formatApplicationDate(application.applied_date)}</span>
                  )}
                  <ApplicationFavoriteButton application={application} disabled={disabled} onToggle={onFavorite} />
                </div>
                <ApplicationStatusSelect application={application} onMove={onMove} disabled={disabled} />
              </article>
            ))}
            {!cards.length && <p className="column-empty">No cards on this page</p>}
          </section>
        );
      })}
    </div>
  );
}
