import axios from "axios";

const client = axios.create({ baseURL: "/api", withCredentials: true });

export async function api(path, { method = "GET", data, signal } = {}) {
  try {
    const response = await client.request({
      url: path,
      method,
      data,
      signal,
      headers: method === "GET" ? undefined : { "X-CSRF-Protection": "1" },
    });
    return response.data.data;
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    const status = error.response?.status;
    if (status === 401 && !path.startsWith("/auth/"))
      window.dispatchEvent(new Event("careerpilot:expired"));
    throw Object.assign(
      new Error(
        error.response?.data?.message ||
          "Could not reach CareerPilot. Try again.",
      ),
      { status },
    );
  }
}
