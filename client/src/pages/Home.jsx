import { Link, Navigate } from "react-router";
import { useAuth } from "../context/AuthContext.jsx";

export default function Home() {
  const { user } = useAuth();

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <main className="center-card panel stack">
      <h1>Job application tracker</h1>

      <div className="actions">
        <Link className="button primary" to="/login">
          Log in
        </Link>

        <Link className="button" to="/register">
          Create an account
        </Link>
      </div>
    </main>
  );
}