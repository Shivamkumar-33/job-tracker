import axios from "axios";

const client = axios.create({
  baseURL: "/api",
  withCredentials: true,
});

export async function api(path, { method = "GET", data, signal } = {}) {
  const requestMethod = method.toUpperCase();

  try {
    const response = await client.request({
      url: path,
      method: requestMethod,
      data,
      signal,
      headers:
        requestMethod === "GET"
          ? undefined
          : { "X-CSRF-Protection": "1" },
    });

    return response.data.data;
  } catch (err) {
    if (axios.isCancel(err)) throw err;

    const status = err.response?.status;
    const message =
      err.response?.data?.message ||
      "Could not reach Shortlist. Try again.";

    if (status === 401 && !path.startsWith("/auth/")) {
      window.dispatchEvent(new Event("careerpilot:expired"));
    }

    throw Object.assign(new Error(message), { status });
  }
}