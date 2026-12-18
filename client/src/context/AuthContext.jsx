import { createContext, useContext, useEffect, useState } from "react";
import { requestApi, setAccessToken } from "../services/apiClient.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    function handleSessionExpired() {
      cancelled = true;
      setAccessToken(null);
      setError("");
      setUser(null);
    }

    async function checkSession() {
      try {
        const session = await requestApi("/auth/session");

        if (!cancelled) {
          setAccessToken(session.accessToken);
          setUser(session.user);
        }
      } catch (err) {
        if (cancelled) return;

        if (err.status === 401) {
          setUser(null);
        } else {
          setError(err.message || "Unable to verify your session.");
        }
      }
    }

    window.addEventListener("roleward:session-expired", handleSessionExpired);

    checkSession();

    return () => {
      cancelled = true;
      window.removeEventListener("roleward:session-expired", handleSessionExpired);
    };
  }, [attempt]);

  async function authenticate(mode, data) {
    const session = await requestApi(`/auth/${mode}`, {
      method: "POST",
      data,
    });

    setError("");
    setAccessToken(session.accessToken);
    setUser(session.user);
  }

  async function logout() {
    await requestApi("/auth/logout", { method: "POST" });
    setAccessToken(null);

    setError("");
    setUser(null);
  }

  function retry() {
    setError("");
    setUser(undefined);
    setAttempt((previous) => previous + 1);
  }

  return (
    <AuthContext.Provider value={{ user, error, authenticate, logout, retry }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }

  return context;
}
