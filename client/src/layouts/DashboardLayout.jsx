import { useState } from "react";
import {
  BarChart3,
  BriefcaseBusiness,
  CalendarDays,
  Columns3,
  LayoutDashboard,
  LogOut,
  Menu,
  MessagesSquare,
} from "lucide-react";
import { NavLink, Outlet } from "react-router";
import { Brand, ErrorMessage } from "../components/ui.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const navigation = [
  ["Dashboard", "/dashboard", LayoutDashboard],
  ["Applications", "/applications", BriefcaseBusiness],
  ["Kanban Board", "/kanban", Columns3],
  ["Interviews", "/interviews", CalendarDays],
  ["Follow-ups", "/follow-ups", MessagesSquare],
  ["Analytics", "/analytics", BarChart3],
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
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
    <div className="workspace">
      <aside
        className={`sidebar ${open ? "open" : ""}`}
        id="workspace-navigation"
      >
        <Brand />
        <nav aria-label="Workspace">
          {navigation.map(([label, path, Icon]) => (
            <NavLink to={path} key={path} onClick={() => setOpen(false)}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="workspace-body">
        <header className="topbar">
          <button
            className="menu-toggle"
            aria-label="Toggle navigation"
            aria-expanded={open}
            aria-controls="workspace-navigation"
            onClick={() => setOpen(!open)}
          >
            <Menu size={20} />
          </button>
          <details className="profile">
            <summary>
              <span className="avatar">
                {user.name.charAt(0).toUpperCase()}
              </span>
              <span>{user.name}</span>
            </summary>
            <div className="profile-popover">
              <p>{user.email}</p>
              <button onClick={signOut} disabled={busy}>
                <LogOut size={16} /> {busy ? "Signing out…" : "Log out"}
              </button>
            </div>
          </details>
        </header>
        <main className="content">
          <ErrorMessage message={error} />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
