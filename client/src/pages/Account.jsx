import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { ErrorMessage } from "../components/ui.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function Account({ register = false }) {
  const { user, authenticate, error: sessionError, retry } = useAuth();
  const location = useLocation();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirm_password: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const bind = (field) => ({
    value: form[field],
    onChange: (event) => setForm({ ...form, [field]: event.target.value }),
  });
  if (user)
    return <Navigate to={location.state?.from || "/dashboard"} replace />;

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (register && form.password !== form.confirm_password)
      return setError("Passwords must match.");
    setBusy(true);
    try {
      await authenticate(
        register ? "register" : "login",
        register ? form : { email: form.email, password: form.password },
      );
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="panel auth-form" onSubmit={submit}>
        <h1>{register ? "Create your account" : "Log in"}</h1>
        {register && (
          <label>
            Full name
            <input
              required
              maxLength={120}
              autoComplete="name"
              {...bind("name")}
            />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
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
            required
            minLength={8}
            autoComplete={register ? "new-password" : "current-password"}
            {...bind("password")}
          />
        </label>
        {register && (
          <label>
            Confirm password
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              aria-invalid={Boolean(
                error && form.password !== form.confirm_password,
              )}
              {...bind("confirm_password")}
            />
          </label>
        )}
        <ErrorMessage message={error || sessionError} />
        {sessionError && (
          <button type="button" onClick={retry}>
            Retry session check
          </button>
        )}
        <button className="primary" disabled={busy || user === undefined}>
          {busy ? "Please wait…" : register ? "Create account" : "Log in"}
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
