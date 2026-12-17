import { Ellipsis, FileText, Pencil, Trash2 } from "lucide-react";
import { Link } from "react-router";

export default function ApplicationActions({ application, disabled, onDelete }) {
  const path = `/applications/${application.id}`;

  function close(disclosure) {
    disclosure.open = false;
    disclosure.querySelector("summary").focus();
  }

  return (
    <details
      className="application-actions"
      name="application-actions"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          event.currentTarget.open = false;
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.stopPropagation();
          close(event.currentTarget);
        }
      }}
    >
      <summary aria-label={`Actions for ${application.role} at ${application.company}`}>
        <Ellipsis size={20} aria-hidden="true" />
      </summary>
      <div className="application-action-links">
        <Link to={path}><FileText size={16} aria-hidden="true" />View details</Link>
        <Link to={`${path}/edit`}><Pencil size={16} aria-hidden="true" />Edit application</Link>
        <button
          type="button"
          className="danger"
          disabled={disabled}
          onClick={(event) => {
            close(event.currentTarget.closest("details"));
            onDelete(application);
          }}
        >
          <Trash2 size={16} aria-hidden="true" /> Delete application
        </button>
      </div>
    </details>
  );
}
