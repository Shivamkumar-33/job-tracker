import { useNavigate } from "react-router";
import ApplicationForm from "../components/ApplicationForm.jsx";
import { PageHeading } from "../components/ui.jsx";
import { api } from "../services/api.js";

export default function AddApplication() {
  const navigate = useNavigate();

  async function handleSave(data) {
    const { id } = await api("/applications", {
      method: "POST",
      data,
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