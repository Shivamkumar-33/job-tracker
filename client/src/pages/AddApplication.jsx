import { useRef } from "react";
import { useNavigate } from "react-router";
import ApplicationForm from "../components/ApplicationForm.jsx";
import { PageHeading } from "../components/SharedComponents.jsx";
import { requestApi } from "../services/apiClient.js";

export default function AddApplication() {
  const navigate = useNavigate();
  const requestKeys = useRef(new Map());

  async function handleSave(data) {
    // Keep the same key for each submitted draft so a lost response is safe to retry.
    const payload = JSON.stringify(data);
    let idempotencyKey = requestKeys.current.get(payload);
    if (!idempotencyKey) {
      idempotencyKey = window.crypto.randomUUID();
      requestKeys.current.set(payload, idempotencyKey);
    }

    const { id } = await requestApi("/applications", {
      method: "POST",
      data,
      idempotencyKey,
    });

    navigate(`/applications/${id}`);
  }

  return (
    <>
      <PageHeading
        title="Add application"
        description="Record a role you’re interested in or have already applied to."
      />

      <ApplicationForm onSave={handleSave} />
    </>
  );
}
