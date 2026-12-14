import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { ErrorMessage } from "../components/ui.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useFormFields } from "../hooks/useFormFields.js";
import { api } from "../services/api.js";

const INITIAL_FIELDS = {
  name: "",
  email: "",
  password: "",
  confirm_password: "",
  code: "",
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
  const { form, bind } = useFormFields(INITIAL_FIELDS);

  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [challenge, setChallenge] = useState("");

  const isVerifyingEmail = register && Boolean(challenge);
  const showPassword = !register || isVerifyingEmail;
  const passwordsMismatch = form.password !== form.confirm_password;

  const submitLabel = !register
    ? "Log in"
    : isVerifyingEmail
      ? "Create account"
      : "Send verification code";

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting || user === undefined) return;

    setError("");

    if (isVerifyingEmail && passwordsMismatch) {
      setError("Passwords must match.");
      return;
    }

    setIsSubmitting(true);

    try {
      if (register && !challenge) {
        const result = await api("/auth/register/code", {
          method: "POST",
          data: { email: form.email },
        });

        setChallenge(result.challenge);
        return;
      }

      const payload = register
        ? { ...form, challenge }
        : {
            email: form.email,
            password: form.password,
          };

      await authenticate(register ? "register" : "login", payload);
    } catch (err) {
      setError(err?.message || "Authentication failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function resetVerification() {
    setChallenge("");
    setError("");
    bind("code").onChange({ target: { value: "" } });
  }

  if (user) {
    return (
      <Navigate
        to={getRedirectPath(location.state?.from)}
        replace
      />
    );
  }

  return (
    <main className="auth-page">
      <form className="panel auth-form" onSubmit={handleSubmit}>
        <h1>{register ? "Create your account" : "Log in"}</h1>

        {isVerifyingEmail && (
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
            readOnly={isVerifyingEmail}
            maxLength={254}
            autoComplete="email"
            {...bind("email")}
          />
        </label>

        {showPassword && (
          <label>
            Password
            <input
              type="password"
              required
              minLength={8}
              autoComplete={
                register ? "new-password" : "current-password"
              }
              {...bind("password")}
            />
          </label>
        )}

        {isVerifyingEmail && (
          <>
            <label>
              Confirm password
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                aria-invalid={Boolean(error && passwordsMismatch)}
                {...bind("confirm_password")}
              />
            </label>

            <label>
              Email verification code
              <input
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{8}"
                maxLength={8}
                {...bind("code")}
              />
            </label>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={resetVerification}
            >
              Request another code
            </button>
          </>
        )}

        <ErrorMessage message={error || sessionError} />

        {sessionError && (
          <button type="button" onClick={retry}>
            Retry session check
          </button>
        )}

        <button
          type="submit"
          className="primary"
          disabled={isSubmitting || user === undefined}
        >
          {isSubmitting ? "Please wait…" : submitLabel}
        </button>

        <Link
          to={register ? "/login" : "/register"}
          state={location.state}
        >
          {register
            ? "Already have an account? Log in"
            : "New to Shortlist? Create an account"}
        </Link>
      </form>
    </main>
  );
}