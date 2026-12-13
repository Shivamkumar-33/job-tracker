import { createContext, useContext, useEffect, useState } from "react";

import { api } from "../services/api.js";

const Auth = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    const expire = () => setUser(null);
    window.addEventListener("careerpilot:expired", expire);
    api("/auth/me", { signal: request.signal })
      .then((profile) => {
        if (!request.signal.aborted) setUser(profile);
      })
      .catch((error) => {
        if (request.signal.aborted) return;
        if (error.status === 401) setUser(null);
        else setError(error.message);
      });
    return () => {
      request.abort();
      window.removeEventListener("careerpilot:expired", expire);
    };
  }, [attempt]);

  async function authenticate(mode, data) {
    setUser(await api(`/auth/${mode}`, { method: "POST", data }));
  }

  async function logout() {
    await api("/auth/logout", { method: "POST" });
    setUser(null);
  }

  return (
    <Auth.Provider
      value={{
        user,
        error,
        authenticate,
        logout,
        retry() {
          setError("");
          setAttempt((old) => old + 1);
        },
      }}
    >
      {children}
    </Auth.Provider>
  );
}

export const useAuth = () => useContext(Auth);
