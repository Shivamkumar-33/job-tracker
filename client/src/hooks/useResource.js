import { useEffect, useState } from "react";
import { requestApi } from "../services/apiClient.js";

export function useResource(path) {
  const [state, setState] = useState(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!path) return;

    const controller = new AbortController();
    const { signal } = controller;

    async function fetchResource() {
      try {
        const data = await requestApi(path, { signal });

        if (signal.aborted) return;

        setState({ data, error: "", path, revision });
      } catch (err) {
        if (signal.aborted) return;

        setState({
          data: null,
          error: err.message || "Failed to load resource.",
          path,
          revision,
        });
      }
    }

    fetchResource();

    return () => controller.abort();
  }, [path, revision]);

  const isCurrent =
    state?.path === path && state?.revision === revision;

  function reload() {
    setRevision((previous) => previous + 1);
  }

  function updateData(update) {
    setState((previous) => {
      if (!previous || previous.path !== path || previous.revision !== revision || previous.error) {
        return previous;
      }
      return { ...previous, data: update(previous.data) };
    });
  }

  return {
    data: isCurrent ? state.data : null,
    isLoading: !isCurrent,
    error: isCurrent ? state.error : "",
    reload,
    updateData,
  };
}
