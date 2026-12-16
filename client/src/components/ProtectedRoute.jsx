import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "../context/AuthContext.jsx";
import { ErrorMessage } from "./SharedComponents.jsx";

export default function ProtectedRoute() {
  const { user, error, retry } = useAuth();
  const { pathname, search, hash } = useLocation();

  if (error) {
    return (
      <main className="center-card panel">
        <ErrorMessage message={error} />
        <button type="button" onClick={retry}>
          Try again
        </button>
      </main>
    );
  }

  if (user === undefined) {
    return (
      <main className="center-card panel" role="status">
        Checking your session…
      </main>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${pathname}${search}${hash}` }}
      />
    );
  }

  return <Outlet />;
}