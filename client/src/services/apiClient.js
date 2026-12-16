import axios from "axios";

const httpClient = axios.create({
  baseURL: "/api",
  withCredentials: true,
  timeout: 30_000,
});
const sessionChanges = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/logout",
]);
let accessToken;
let pendingRefresh;
let sessionQueue = Promise.resolve();

export function setAccessToken(token) {
  accessToken = token;
}

async function send(
  path,
  { method = "GET", data, signal, idempotencyKey, sessionId },
  token,
) {
  try {
    const response = await httpClient.request({
      url: path,
      method,
      data,
      signal,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(method.toUpperCase() !== "GET" && { "X-CSRF-Protection": "1" }),
        ...(idempotencyKey && { "Idempotency-Key": idempotencyKey }),
        ...(sessionId && { "X-Session-Id": sessionId }),
      },
    });
    return response.data.data;
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      throw new Error(
        idempotencyKey
          ? "The request timed out. Your application may have been saved. Retry with the same details to avoid a duplicate."
          : "The request timed out. Try again.",
        { cause: error },
      );
    }
    throw Object.assign(
      new Error(
        error.response?.data?.message || "Could not reach Roleward. Try again.",
      ),
      {
        status: error.response?.status,
      },
    );
  }
}

function runSessionRequest(request) {
  // Cookie-writing requests share a lock so a late refresh cannot overwrite a login or logout.
  if (navigator.locks) return navigator.locks.request("roleward-refresh", request);

  const operation = sessionQueue.then(request);
  sessionQueue = operation.catch(() => {});
  return operation;
}

function renew(sessionId) {
  if (!pendingRefresh) {
    const refresh = async () => {
      const options = { method: "POST", sessionId };
      try {
        return await send("/auth/session", options);
      } catch (error) {
        if (error.status !== 409) throw error;
        // A sibling tab won rotation. Give the browser time to apply its cookie.
        await new Promise((resolve) => window.setTimeout(resolve, 200));
        return send("/auth/session", options);
      }
    };
    pendingRefresh = runSessionRequest(refresh).finally(() => {
      pendingRefresh = null;
    });
  }
  return pendingRefresh;
}

function sessionId(token) {
  const encoded = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(window.atob(encoded)).sid;
}

export async function requestApi(path, options = {}) {
  if (path === "/auth/session") return renew();
  const token = accessToken;
  if (sessionChanges.has(path)) {
    return runSessionRequest(() => send(path, options, token));
  }
  try {
    return await send(path, options, token);
  } catch (error) {
    if (
      error.status !== 401 ||
      !token ||
      options.signal?.aborted ||
      (path.startsWith("/auth/") && path !== "/auth/me")
    )
      throw error;
    const id = sessionId(token);
    try {
      if (token === accessToken) {
        const session = await renew(id);
        if (sessionId(session.accessToken) !== id) throw error;
        if (token === accessToken) setAccessToken(session.accessToken);
      }
      if (!accessToken || sessionId(accessToken) !== id) throw error;
      return await send(path, options, accessToken);
    } catch (failure) {
      if (
        failure.status === 401 &&
        accessToken &&
        sessionId(accessToken) === id
      ) {
        window.dispatchEvent(new Event("roleward:session-expired"));
      }
      throw failure;
    }
  }
}
