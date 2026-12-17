import { useState } from "react";
import { requestApi } from "../services/apiClient.js";

export function useApplicationFavorite(onSaved, onError) {
  const [savingFavorite, setSavingFavorite] = useState(false);

  async function toggleFavorite(application) {
    if (savingFavorite) return;

    setSavingFavorite(true);
    onError("");
    try {
      const result = await requestApi(`/applications/${application.id}/favorite`, {
        method: "PATCH",
        data: { is_favorite: !application.is_favorite },
      });
      onSaved(result);
    } catch (error) {
      onError(error.message || "Failed to update favorite.");
    } finally {
      setSavingFavorite(false);
    }
  }

  return { savingFavorite, toggleFavorite };
}
