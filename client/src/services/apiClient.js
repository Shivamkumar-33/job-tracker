import axios from "axios";

const httpClient = axios.create({
  baseURL: "/api",
  withCredentials: true,
});

let accessToken;
export function setAccessToken(token) {
  accessToken = token;
}

export async function requestApi(
  path,
  { method = "GET", data, signal, idempotencyKey } = {},
) {
  const requestMethod = method.toUpperCase();

  const token = accessToken;
  try {
    const response = await httpClient.request({
      url: path,
      method: requestMethod,
      data,
      signal,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(requestMethod !== "GET" && { "X-CSRF-Protection": "1" }),
        ...(idempotencyKey && { "Idempotency-Key": idempotencyKey }),
      },
    });

    return response.data.data;
  } catch (error) {
    if (axios.isCancel(error)) throw error;

    const status = error.response?.status;
    const message =
      error.response?.data?.message || "Could not reach Roleward. Try again.";

    if (
      status === 401 &&
      token === accessToken &&
      (path === "/auth/me" || !path.startsWith("/auth/"))
    ) {
      window.dispatchEvent(new Event("roleward:session-expired"));
    }

    throw Object.assign(new Error(message), { status });
  }
}
