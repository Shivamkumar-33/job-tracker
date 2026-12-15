import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  ListFilter,
} from "lucide-react";
import { Link, Navigate } from "react-router";
import { StatusBadge } from "../components/ui.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const exampleApplications = [
  { company: "Northstar", role: "Product Designer", status: "Interview" },
  { company: "Fieldwork", role: "Frontend Engineer", status: "Applied" },
  { company: "Forma", role: "Design Engineer", status: "Saved" },
];

export default function Home() {
  const { user } = useAuth();

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <main className="landing">
      <section className="landing-hero">
        <div className="landing-copy">
          <h1>Keep your job search on track.</h1>
          <p>
            Save roles, track applications, and see where every opportunity
            stands.
          </p>
          <div className="landing-actions">
            <Link className="button primary" to="/register">
              Create an account <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link className="button" to="/login">
              Log in
            </Link>
          </div>
        </div>

        <figure className="landing-preview">
          <figcaption>
            <BriefcaseBusiness size={18} aria-hidden="true" />
            Applications preview
          </figcaption>
          <ul>
            {exampleApplications.map(({ company, role, status }) => (
              <li key={company}>
                <div>
                  <strong>{company}</strong>
                  <p>{role}</p>
                </div>
                <StatusBadge status={status} />
              </li>
            ))}
          </ul>
        </figure>
      </section>

      <section className="landing-features" aria-label="Shortlist features">
        <div>
          <BriefcaseBusiness size={20} aria-hidden="true" />
          <h2>Save roles</h2>
          <p>Keep job links and notes together.</p>
        </div>
        <div>
          <ListFilter size={20} aria-hidden="true" />
          <h2>Find applications</h2>
          <p>Search by company and filter by status.</p>
        </div>
        <div>
          <CalendarDays size={20} aria-hidden="true" />
          <h2>Track progress</h2>
          <p>See how many applications are at each stage.</p>
        </div>
      </section>
    </main>
  );
}
