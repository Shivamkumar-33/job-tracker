import axios from "axios";

const client = axios.create({
  baseURL: "/api",
  withCredentials: true,
});

let accessToken;
export function setAccessToken(token) {
  accessToken = token;
}

export async function api(path, { method = "GET", data, signal } = {}) {
  const requestMethod = method.toUpperCase();

  const token = accessToken;
  try {
    const response = await client.request({
      url: path,
      method: requestMethod,
      data,
      signal,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(requestMethod !== "GET" && { "X-CSRF-Protection": "1" }),
      },
    });

    return response.data.data;
  } catch (err) {
    if (axios.isCancel(err)) throw err;

    const status = err.response?.status;
    const message =
      err.response?.data?.message || "Could not reach Shortlist. Try again.";

    if (
      status === 401 &&
      token === accessToken &&
      (path === "/auth/me" || !path.startsWith("/auth/"))
    ) {
      window.dispatchEvent(new Event("careerpilot:expired"));
    }

    throw Object.assign(new Error(message), { status });
  }
}
