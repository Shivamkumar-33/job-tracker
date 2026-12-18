import MobileMenu from "../components/MobileMenu.jsx";
import {
  ArrowRight,
  ListChecks,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { Link, Navigate } from "react-router";
import { Brand } from "../components/SharedComponents.jsx";
import { ThemeToggle } from "../layouts/DashboardLayout.jsx";
import { DashboardPreview } from "../components/LandingPreviews.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import "./landing.css";

const WORKFLOW_STEPS = [
  [
    UserRound,
    "Create your account",
    "Set up your personal job tracking workspace.",
  ],
  [
    ListChecks,
    "Add your applications",
    "Record companies, roles, application dates and statuses.",
  ],
  [
    TrendingUp,
    "Move forward",
    "Track your progress and manage your next career move.",
  ],
];
function SectionLinks() {
  return (
    <>
      <a href="#how-it-works">How it works</a>
    </>
  );
}
function SignupLink({ children }) {
  return (
    <Link className="rw-cta" to="/register">
      {children}
      <ArrowRight size={17} aria-hidden="true" />
    </Link>
  );
}
export default function Home() {
  const { user } = useAuth();
  if (user) return <Navigate to="/dashboard" replace />;
  return (
    <div className="rw">
      <header className="rw-header">
        <nav className="rw-wrap" aria-label="Primary">
          <Brand />
          <div className="rw-links">
            <SectionLinks />
          </div>
          <div className="rw-actions">
            <MobileMenu><SectionLinks /><Link to="/login">Log in</Link></MobileMenu>
            <ThemeToggle />
            <Link to="/login">Log in</Link>
          </div>
        </nav>
      </header>
      <main>
        <section className="rw-hero rw-wrap">
          <h1>
            Your next move
            <br />
            starts <em>here.</em>
          </h1>
          <p>
            From your first application to your next offer, Roleward brings your
            entire job search into one organized workspace.
          </p>
          <div className="rw-hero-actions">
            <SignupLink>Create an account</SignupLink>
          </div>
          <DashboardPreview />
        </section>
        <section id="how-it-works" className="rw-band">
          <div className="rw-wrap rw-section">
            <h2>How it works</h2>
            <ol className="rw-steps">
              {WORKFLOW_STEPS.map(([Icon, title, description], i) => (
                <li key={title}>
                  <small>
                    <Icon size={18} /> Step 0{i + 1}
                  </small>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>
      <footer className="rw-wrap rw-footer">
        <div>
          <Brand />
        </div>
        <nav aria-label="Footer">
          <SectionLinks />
          <Link to="/login">Log in</Link>
        </nav>
        <small>© {new Date().getFullYear()} Roleward</small>
      </footer>
    </div>
  );
}
