import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { ErrorMessage } from "../components/ui.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useFormFields } from "../hooks/useFormFields.js";
import { api } from "../services/api.js";

export default function Account({ register = false }) {
  const { user, authenticate, error: sessionError, retry } = useAuth();
  const location = useLocation();
  const { form, bind } = useFormFields({
    name: "",
    email: "",
    password: "",
    confirm_password: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const verifyingEmail = register && Boolean(challenge);
  const submitLabel = verifyingEmail
    ? "Create account"
    : "Send verification code";
  if (user) {
    const from = location.state?.from;
    const destination =
      typeof from === "string" &&
      /^\/(?:dashboard|applications)(?:[/?#]|$)/i.test(from)
        ? from
        : "/dashboard";
    return <Navigate to={destination} replace />;
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || user === undefined) return;
    setError("");
    if (verifyingEmail && form.password !== form.confirm_password)
      return setError("Passwords must match.");
    setBusy(true);
    try {
      if (register && !challenge) {
        const result = await api("/auth/register/code", {
          method: "POST",
          data: { email: form.email },
        });
        setChallenge(result.challenge);
        return;
      }
      await authenticate(
        register ? "register" : "login",
        register
          ? { ...form, challenge, code }
          : { email: form.email, password: form.password },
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
        {verifyingEmail && (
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
            readOnly={Boolean(challenge)}
            required
            maxLength={254}
            autoComplete="email"
            {...bind("email")}
          />
        </label>
        {(!register || verifyingEmail) && (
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
        )}
        {verifyingEmail && (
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
        {verifyingEmail && (
          <>
            <label>
              Email verification code
              <input
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{8}"
                maxLength={8}
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setChallenge("");
                setCode("");
                setError("");
              }}
            >
              Request another code
            </button>
          </>
        )}
        {sessionError && (
          <button type="button" onClick={retry}>
            Retry session check
          </button>
        )}
        <button className="primary" disabled={busy || user === undefined}>
          {busy ? "Please wait…" : register ? submitLabel : "Log in"}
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
