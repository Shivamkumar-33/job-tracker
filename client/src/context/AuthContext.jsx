import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../services/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    function handleSessionExpired() {
      controller.abort();
      setError("");
      setUser(null);
    }

    async function checkSession() {
      try {
        const profile = await api("/auth/me", { signal });

        if (!signal.aborted) {
          setUser(profile);
        }
      } catch (err) {
        if (signal.aborted) return;

        if (err.status === 401) {
          setUser(null);
        } else {
          setError(err.message || "Unable to verify your session.");
        }
      }
    }

    window.addEventListener("careerpilot:expired", handleSessionExpired);

    checkSession();

    return () => {
      controller.abort();
      window.removeEventListener(
        "careerpilot:expired",
        handleSessionExpired
      );
    };
  }, [attempt]);

  async function authenticate(mode, data) {
    const profile = await api(`/auth/${mode}`, {
      method: "POST",
      data,
    });

    setError("");
    setUser(profile);
  }

  async function logout() {
    await api("/auth/logout", { method: "POST" });

    setError("");
    setUser(null);
  }

  function retry() {
    setError("");
    setUser(undefined);
    setAttempt((previous) => previous + 1);
  }

  return (
    <AuthContext.Provider
      value={{ user, error, authenticate, logout, retry }}
    >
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