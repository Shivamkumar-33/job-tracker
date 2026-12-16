import "./account.css";
import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { ErrorMessage } from "../components/SharedComponents.jsx";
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

export default function Account({ isRegistering = false }) {
  const { user, authenticate, error: sessionError, retry } = useAuth();
  const location = useLocation();
  const { form, bind } = useFormFields(
    isRegistering
      ? { ...INITIAL_FIELDS, firstName: "", lastName: "" }
      : INITIAL_FIELDS,
  );

  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting || user === undefined) return;

    setError("");

    setIsSubmitting(true);

    try {
      await authenticate(isRegistering ? "register" : "login", form);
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
      <aside className="auth-showcase" aria-label="Roleward">
        <img src="/account-preview-dark.webp" alt="" width="1200" height="900" />
        <div className="auth-showcase-copy">
          <p className="auth-showcase-title">Your next move starts here.</p>
          <p>Track applications. Manage opportunities. Move forward.</p>
        </div>
      </aside>
      <form className="auth-form" onSubmit={handleSubmit}>
        <header className="auth-intro">
          <h1>{isRegistering ? "Create your account" : "Welcome back"}</h1>
          <p>
            {isRegistering
              ? "Create an account to track your job applications."
              : "Log in to manage your job applications."}
          </p>
        </header>

        {isRegistering && (
          <div className="auth-names">
            <label>
              First name
              <input
                required
                maxLength={120}
                autoComplete="given-name"
                placeholder="First name"
                {...bind("firstName")}
              />
            </label>
            <label>
              Last name
              <input
                required
                maxLength={120}
                autoComplete="family-name"
                placeholder="Last name"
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

        <div className="auth-password">
          <label>
            Password
            <input
              type={isPasswordVisible ? "text" : "password"}
              placeholder={"\u2022".repeat(8)}
              required
              aria-describedby={isRegistering ? "password-help" : undefined}
              minLength={8}
              autoComplete={isRegistering ? "new-password" : "current-password"}
              {...bind("password")}
            />
          </label>
          <button
            className="auth-password-toggle"
            aria-label={isPasswordVisible ? "Hide password" : "Show password"}
            type="button"
            onClick={() => setIsPasswordVisible((isVisible) => !isVisible)}
          >
            {isPasswordVisible ? "Hide" : "Show"}
          </button>
        </div>
        {isRegistering && (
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
          className="primary auth-submit"
          disabled={isSubmitting || user === undefined}
        >
          {isSubmitting ? "Please wait…" : isRegistering ? "Sign up" : "Log in"}
          {!isSubmitting && <span aria-hidden="true">&rarr;</span>}
        </button>

        <Link to={isRegistering ? "/login" : "/register"} state={location.state}>
          {isRegistering
            ? "Already have an account? Log in"
            : "New to Roleward? Create an account"}
        </Link>
      </form>
    </main>
  );
}
