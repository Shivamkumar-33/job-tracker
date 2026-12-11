import {
  ArrowRight,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Columns3,
} from "lucide-react";
import { Link } from "react-router";
import { Brand } from "../components/ui.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function Home() {
  const { user } = useAuth();
  return (
    <div className="landing">
      <header className="landing-header">
        <Brand />
        <Link className="button" to={user ? "/dashboard" : "/login"}>
          {user ? "Dashboard" : "Log in"}
        </Link>
      </header>
      <main className="landing-content">
        <section className="hero">
          <h1>
            Track smarter.
            <br />
            Apply better.
            <br />
            <span>Get hired.</span>
          </h1>
          <p>
            Manage job applications, interviews, and follow-ups in one private
            workspace.
          </p>
          <Link
            className="button primary"
            to={user ? "/dashboard" : "/register"}
          >
            {user ? "Open dashboard" : "Create an account"}
            <ArrowRight size={18} />
          </Link>
        </section>
        <div className="feature-grid">
          <article className="panel">
            <Columns3 />
            <h2>Track applications</h2>
            <p>See progress and move applications through your Kanban board.</p>
          </article>
          <article className="panel">
            <CalendarDays />
            <h2>Plan your next step</h2>
            <p>Schedule interviews and keep track of when to follow up.</p>
          </article>
          <article className="panel">
            <ChartNoAxesColumnIncreasing />
            <h2>Measure progress</h2>
            <p>See application activity, interview rates, and offers.</p>
          </article>
        </div>
      </main>
    </div>
  );
}
