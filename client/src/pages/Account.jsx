import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { ErrorMessage } from "../components/ui.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useFormFields } from "../hooks/useFormFields.js";
const INITIAL_FIELDS = {
  email: "",
  password: "",
};

function getRedirectPath(from) {
  return typeof from === "string" &&
    /^\/(?:dashboard|applications)(?:[/?#]|$)/i.test(from)
    ? from
    : "/dashboard";
}

export default function Account({ register = false }) {
  const { user, authenticate, error: sessionError, retry } = useAuth();
  const location = useLocation();
  const { form, bind } = useFormFields(
    register
      ? { ...INITIAL_FIELDS, firstName: "", lastName: "" }
      : INITIAL_FIELDS,
  );

  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting || user === undefined) return;

    setError("");

    setIsSubmitting(true);

    try {
      await authenticate(register ? "register" : "login", form);
    } catch (err) {
      setError(err?.message || "Authentication failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (user) {
    return <Navigate to={getRedirectPath(location.state?.from)} replace />;
  }

  return (
    <main className="auth-page">
      <form className="auth-form" onSubmit={handleSubmit}>
        <header className="auth-intro">
          <h1>{register ? "Welcome to Shortlist" : "Welcome back"}</h1>
          <p>
            {register
              ? "Create an account to track your job applications."
              : "Log in to manage your job applications."}
          </p>
        </header>

        {register && (
          <div className="auth-names">
            <label>
              First name
              <input
                required
                maxLength={120}
                autoComplete="given-name"
                placeholder="Tyler"
                {...bind("firstName")}
              />
            </label>
            <label>
              Last name
              <input
                required
                maxLength={120}
                autoComplete="family-name"
                placeholder="Durden"
                {...bind("lastName")}
              />
            </label>
          </div>
        )}
        <label>
          Email address
          <input
            type="email"
            placeholder="you@example.com"
            required
            maxLength={254}
            autoComplete="email"
            {...bind("email")}
          />
        </label>

        <label>
          Password
          <input
            type="password"
            placeholder={"\u2022".repeat(8)}
            required
            aria-describedby={register ? "password-help" : undefined}
            minLength={8}
            autoComplete={register ? "new-password" : "current-password"}
            {...bind("password")}
          />
        </label>
        {register && (
          <p id="password-help">
            Use at least 8 characters and at most 72 bytes.
          </p>
        )}
        <ErrorMessage message={error || sessionError} />

        {sessionError && (
          <button type="button" onClick={retry}>
            Retry session check
          </button>
        )}

        <button
          type="submit"
          className="auth-submit"
          disabled={isSubmitting || user === undefined}
        >
          {isSubmitting ? "Please wait…" : register ? "Sign up" : "Log in"}
          {!isSubmitting && <span aria-hidden="true">&rarr;</span>}
        </button>

        <Link to={register ? "/login" : "/register"} state={location.state}>
          {register
            ? "Already have an account? Log in"
            : "New to Shortlist? Create an account"}
        </Link>
      </form>
    </main>
  );
}
