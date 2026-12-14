import { useNavigate, useParams } from "react-router";
import ApplicationForm from "../components/ApplicationForm.jsx";
import { PageHeading, Resource } from "../components/ui.jsx";
import { api } from "../services/api.js";
import { useResource } from "../hooks/useResource.js";

export default function EditApplication() {
  const { id } = useParams();
  const navigate = useNavigate();
  const applicationPath = `/applications/${id}`;
  const resource = useResource(applicationPath);

  async function saveApplication(data) {
    await api(applicationPath, { method: "PUT", data });
    navigate(applicationPath);
  }

  return (
    <>
      <PageHeading title="Edit application" />
      <Resource resource={resource}>
        {(row) => (
          <ApplicationForm key={id} row={row} onSave={saveApplication} />
        )}
      </Resource>
    </>
  );
}
