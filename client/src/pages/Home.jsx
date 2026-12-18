import MobileMenu from "../components/MobileMenu.jsx";
import {
  ArrowRight,
  Check,
  Folder,
  ListChecks,
  NotebookPen,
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
            <MobileMenu><SectionLinks /><Link to="/login">Log in</Link><Link to="/register">Get started</Link></MobileMenu>
            <ThemeToggle />
            <Link to="/login">Log in</Link>
            <SignupLink>Get started</SignupLink>
          </div>
        </nav>
      </header>
      <main>
        <section className="rw-hero rw-wrap">
          <p className="rw-intro">
            <span />A smarter way to manage your job search.
          </p>
          <h1>
            Your next move
            <br />
            starts <em>here.</em>
          </h1>
          <strong>
            Track applications. Manage opportunities. Move forward.
          </strong>
          <p>
            From your first application to your next offer, Roleward brings your
            entire job search into one organized workspace.
          </p>
          <div className="rw-hero-actions">
            <SignupLink>Start tracking for free</SignupLink>
          </div>
          <DashboardPreview />
        </section>
        <section className="rw-band">
          <div className="rw-wrap rw-problem">
            <h2>
              Job searching is hard enough. Staying organized shouldn't be.
            </h2>
            <p>
              Leave scattered spreadsheets, forgotten applications and messy
              notes behind. Roleward gives you a clear view of every
              opportunity, so you can focus on your next career move.
            </p>
            <div className="rw-benefits">
              {[
                [Folder, "Stay organized."],
                [TrendingUp, "Track your progress."],
                [NotebookPen, "Keep important details together."],
              ].map(([Icon, label]) => (
                <strong key={label}>
                  <Icon size={20} />
                  {label}
                </strong>
              ))}
            </div>
          </div>
        </section>
        <section id="how-it-works" className="rw-band">
          <div className="rw-wrap rw-section">
            <h2>Three simple steps. One clear direction.</h2>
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
        <section className="rw-wrap rw-privacy">
          <div>
            <h2>Your career journey. Your private workspace.</h2>
            <p>
              Your applications belong to you. Roleward keeps your job search
              organized in a personal, authenticated workspace.
            </p>
          </div>
          <ul>
            {[
              "Password-protected sign-in",
              "User-specific application access",
              "Private application management",
              "Responsive experience",
            ].map((label) => (
              <li key={label}>
                <Check size={17} />
                {label}
              </li>
            ))}
          </ul>
        </section>
        <section className="rw-final">
          <small className="rw-label">The next chapter is yours.</small>
          <h2>Your next opportunity starts with a step forward.</h2>
          <p>Stay organized. Stay focused. Keep moving with Roleward.</p>
          <SignupLink>Get started for free</SignupLink>
        </section>
      </main>
      <footer className="rw-wrap rw-footer">
        <div>
          <Brand />
          <p>Track applications. Manage opportunities. Move forward.</p>
        </div>
        <nav aria-label="Footer">
          <SectionLinks />
          <Link to="/login">Log in</Link>
          <Link to="/register">Sign up</Link>
        </nav>
        <small>© {new Date().getFullYear()} Roleward</small>
      </footer>
    </div>
  );
}
