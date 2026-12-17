import MobileMenu from "../components/MobileMenu.jsx";
import { useEffect, useState } from "react";
import { LogOut, Moon, Sun } from "lucide-react";
import { NavLink, Outlet } from "react-router";
import { Brand, ErrorMessage } from "../components/SharedComponents.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { THEME_STORAGE_KEY } from "../utils/themeStorage.js";

const THEME_QUERY = "(prefers-color-scheme: dark)";

export function ThemeToggle() {
  const root = document.documentElement;

  const [isDark, setIsDark] = useState(() =>
    root.dataset.theme
      ? root.dataset.theme === "dark"
      : window.matchMedia(THEME_QUERY).matches
  );

  useEffect(() => {
    const systemTheme = window.matchMedia(THEME_QUERY);

    function syncTheme() {
      if (!root.dataset.theme) {
        setIsDark(systemTheme.matches);
      }
    }

    syncTheme();
    systemTheme.addEventListener("change", syncTheme);

    return () => {
      systemTheme.removeEventListener("change", syncTheme);
    };
  }, [root]);

  function toggleTheme() {
    const nextTheme = isDark ? "light" : "dark";

    root.dataset.theme = nextTheme;
    setIsDark(nextTheme === "dark");

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Theme remains active when storage is unavailable.
    }
  }

  const ThemeIcon = isDark ? Moon : Sun;

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label="Dark mode"
      aria-pressed={isDark}
      title={`Switch to ${isDark ? "light" : "dark"} mode`}
      onClick={toggleTheme}
    >
      <ThemeIcon size={17} aria-hidden="true" />
    </button>
  );
}

function ProfileMenu({ user, logout }) {
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState("");

  async function handleLogout() {
    if (isSigningOut) return;

    setError("");
    setIsSigningOut(true);

    try {
      await logout();
    } catch (err) {
      setError(err?.message || "Failed to log out.");
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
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

        <button
          type="button"
          onClick={handleLogout}
          disabled={isSigningOut}
        >
          <LogOut size={16} aria-hidden="true" />
          {isSigningOut ? "Signing out…" : "Log out"}
        </button>
      </div>
    </details>
  );
}

export function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="dashboard-header">
      {user && <a className="workspace-skip" href="#workspace-content">Skip to workspace</a>}
      <div className="header-inner">
        <Brand />

        {user && (
          <nav className="workspace-nav" aria-label="Workspace">
            <NavLink to="/dashboard">Dashboard</NavLink>
            <NavLink to="/applications" end>Applications</NavLink>
          </nav>
        )}

        <div className="header-actions">
          {user && (
            <MobileMenu>
              <NavLink to="/dashboard">Dashboard</NavLink>
              <NavLink to="/applications" end>Applications</NavLink>
              <NavLink to="/applications/new">Add application</NavLink>
            </MobileMenu>
          )}
          <ThemeToggle />

          {user && <ProfileMenu user={user} logout={logout} />}
        </div>
      </div>
    </header>
  );
}

export default function DashboardLayout() {
  return (
    <main className="content" tabIndex={-1} id="workspace-content">
      <Outlet />
    </main>
  );
}
