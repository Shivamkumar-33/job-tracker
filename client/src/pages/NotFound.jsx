import { Link } from "react-router";
import { useAuth } from "../context/AuthContext.jsx";

export default function NotFound() {
  const { user } = useAuth();

  return (
    <main className="center-card panel">
      <h1>Page not found</h1>

      <Link to={user ? "/dashboard" : "/"}>
        Back to {user ? "dashboard" : "home"}
      </Link>
    </main>
  );
}