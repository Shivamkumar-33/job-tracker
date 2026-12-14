import { useNavigate, useParams } from "react-router";
import ApplicationForm from "../components/ApplicationForm.jsx";
import { PageHeading, Resource } from "../components/ui.jsx";
import { useResource } from "../hooks/useResource.js";
import { api } from "../services/api.js";

export default function EditApplication() {
  const { id } = useParams();
  const navigate = useNavigate();

  const applicationPath = `/applications/${id}`;
  const resource = useResource(applicationPath);

  async function handleSave(data) {
    await api(applicationPath, {
      method: "PUT",
      data,
    });

    navigate(applicationPath);
  }

  return (
    <>
      <PageHeading title="Edit application" />

      <Resource resource={resource}>
        {(row) => (
          <ApplicationForm
            key={id}
            row={row}
            onSave={handleSave}
          />
        )}
      </Resource>
    </>
  );
}