import { useNavigate, useParams } from "react-router";
import ApplicationForm from "../components/ApplicationForm.jsx";
import { PageHeading, Resource } from "../components/ui.jsx";
import { api } from "../services/api.js";
import { useResource } from "../hooks/useResource.js";

export default function EditApplication() {
  const { id } = useParams();
  const navigate = useNavigate();
  const resource = useResource(`/applications/${id}`);
  return (
    <>
      <PageHeading title="Edit application" />
      <Resource resource={resource}>
        {(row) => (
          <ApplicationForm
            row={row}
            onSave={async (data) => {
              await api(`/applications/${id}`, { method: "PUT", data });
              navigate(`/applications/${id}`);
            }}
          />
        )}
      </Resource>
    </>
  );
}
