import "./account.css";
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

  const [showPassword, setShowPassword] = useState(false);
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
      <aside className="auth-showcase" aria-label="Roleward">
        <img src="/career-portal.webp" alt="" width="1200" height="900" />
        <div className="auth-showcase-copy">
          <p className="auth-showcase-title">Your next move starts here.</p>
          <p>Track applications. Manage opportunities. Move forward.</p>
        </div>
      </aside>
      <form className="auth-form" onSubmit={handleSubmit}>
        <header className="auth-intro">
          <h1>{register ? "Create your account" : "Welcome back"}</h1>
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
              type={showPassword ? "text" : "password"}
              placeholder={"\u2022".repeat(8)}
              required
              aria-describedby={register ? "password-help" : undefined}
              minLength={8}
              autoComplete={register ? "new-password" : "current-password"}
              {...bind("password")}
            />
          </label>
          <button
            className="auth-password-toggle"
            aria-label={showPassword ? "Hide password" : "Show password"}
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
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
          className="primary auth-submit"
          disabled={isSubmitting || user === undefined}
        >
          {isSubmitting ? "Please wait…" : register ? "Sign up" : "Log in"}
          {!isSubmitting && <span aria-hidden="true">&rarr;</span>}
        </button>

        <Link to={register ? "/login" : "/register"} state={location.state}>
          {register
            ? "Already have an account? Log in"
            : "New to Roleward? Create an account"}
        </Link>
      </form>
    </main>
  );
}
