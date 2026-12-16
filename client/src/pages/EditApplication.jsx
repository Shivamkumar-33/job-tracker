import { useNavigate, useParams } from "react-router";
import ApplicationForm from "../components/ApplicationForm.jsx";
import { PageHeading, ResourceState } from "../components/SharedComponents.jsx";
import { useResource } from "../hooks/useResource.js";
import { requestApi } from "../services/apiClient.js";

export default function EditApplication() {
  const { id } = useParams();
  const navigate = useNavigate();

  const applicationPath = `/applications/${id}`;
  const resource = useResource(applicationPath);

  async function handleSave(data) {
    await requestApi(applicationPath, {
      method: "PUT",
      data,
    });

    navigate(applicationPath);
  }

  return (
    <>
      <PageHeading title="Edit application" />

      <ResourceState resource={resource}>
        {(row) => (
          <ApplicationForm
            key={id}
            row={row}
            onSave={handleSave}
          />
        )}
      </ResourceState>
    </>
  );
}