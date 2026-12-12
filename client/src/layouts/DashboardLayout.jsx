import { useEffect, useState } from "react";
import { LogOut, Moon, Sun } from "lucide-react";
import { NavLink, Outlet } from "react-router";
import { Brand, ErrorMessage } from "../components/ui.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const navigation = [["Dashboard", "/dashboard"]];

function ThemeToggle() {
  const root = document.documentElement;
  const [dark, setDark] = useState(() =>
    root.dataset.theme
      ? root.dataset.theme === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches,
  );

  useEffect(() => {
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    function update() {
      if (!root.dataset.theme) setDark(system.matches);
    }
    update();
    system.addEventListener("change", update);
    return () => system.removeEventListener("change", update);
  }, [root]);

  function toggle() {
    const theme = dark ? "light" : "dark";
    root.dataset.theme = theme;
    setDark(!dark);
    try {
      window.localStorage.setItem("shortlist-theme", theme);
    } catch {
      // The chosen mode still applies for this page when storage is unavailable.
    }
  }

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label="Dark mode"
      aria-pressed={dark}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggle}
    >
      {dark ? <Moon size={17} aria-hidden /> : <Sun size={17} aria-hidden />}
    </button>
  );
}

export function Header() {
  const { user, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await logout();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <header className="topbar">
      <div className="header-inner">
        <Brand />
        {user && (
          <nav className="workspace-nav" aria-label="Workspace">
            {navigation.map(([label, path]) => (
              <NavLink key={path} to={path}>
                {label}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="header-actions">
          <ThemeToggle />
          {user && (
            <details className="profile">
              <summary aria-label="Account">
                <span className="avatar">
                  {user.name.charAt(0).toUpperCase()}
                </span>
              </summary>
              <div className="profile-popover">
                <strong>{user.name}</strong>
                <p>{user.email}</p>
                <ErrorMessage message={error} />
                <button type="button" onClick={signOut} disabled={busy}>
                  <LogOut size={16} /> {busy ? "Signing out…" : "Log out"}
                </button>
              </div>
            </details>
          )}
        </div>
      </div>
    </header>
  );
}

export default function DashboardLayout() {
  return (
    <main className="content">
      <Outlet />
    </main>
  );
}
