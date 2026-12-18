import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { requestApi } from "../services/apiClient.js";
import { ErrorMessage } from "./SharedComponents.jsx";

export default function DeleteApplicationDialog({ application, onClose, onDeleted }) {
  const dialog = useRef(null);
  const cancel = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    dialog.current.showModal();
    cancel.current.focus();
  }, []);

  function closeDialog() {
    dialog.current.close();
    // Finish unmounting before another delete request can reopen the dialog.
    flushSync(onClose);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isDeleting) return;

    setIsDeleting(true);
    setError("");
    try {
      await requestApi(`/applications/${application.id}`, { method: "DELETE" });
    } catch (failure) {
      setError(failure.message || "Failed to delete application.");
      setIsDeleting(false);
      return;
    }

    if (!dialog.current) return;
    closeDialog();
    onDeleted(application);
  }

  return (
    <dialog
      ref={dialog}
      className="application-dialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!isDeleting) closeDialog();
      }}
    >
      <form onSubmit={handleSubmit}>
        <h2 id={titleId}>Delete application?</h2>
        <p id={descriptionId} aria-live="polite">
          {isDeleting ? "Deleting" : "Permanently delete"} your {application.role} application at {application.company}{isDeleting ? "…" : "?"}
        </p>
        <ErrorMessage message={error} />
        <div className="actions">
          <button
            ref={cancel}
            type="button"
            disabled={isDeleting}
            onClick={closeDialog}
          >
            Cancel
          </button>
          <button className="danger" type="submit" disabled={isDeleting}>
            {isDeleting ? "Deleting…" : "Delete application"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
