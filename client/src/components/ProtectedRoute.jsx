import { Navigate, Outlet, useLocation } from "react-router";

import { useAuth } from "../context/AuthContext.jsx";
import { ErrorMessage } from "./ui.jsx";

export default function ProtectedRoute() {
  const { user, error, retry } = useAuth();
  const location = useLocation();
  if (error)
    return (
      <main className="center-card panel">
        <ErrorMessage message={error} />
        <button onClick={retry}>Try again</button>
      </main>
    );
  if (user === undefined)
    return (
      <main className="center-card panel" role="status">
        Checking your session…
      </main>
    );
  return user ? (
    <Outlet />
  ) : (
    <Navigate
      to="/login"
      replace
      state={{ from: location.pathname + location.search + location.hash }}
    />
  );
}
