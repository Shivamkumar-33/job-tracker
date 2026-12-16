import { useNavigate } from "react-router";
import ApplicationForm from "../components/ApplicationForm.jsx";
import { PageHeading } from "../components/SharedComponents.jsx";
import { requestApi } from "../services/apiClient.js";

export default function AddApplication() {
  const navigate = useNavigate();

  async function handleSave(data, idempotencyKey) {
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
