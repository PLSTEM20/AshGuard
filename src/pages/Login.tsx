import { Eye, EyeOff, KeyRound, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { errorMessage } from "../api";
import AuthShell from "../components/AuthShell";
import { Spinner } from "../components/Loading";
import { useAuth } from "../context/AuthContext";
import { DEMO_ACCOUNTS } from "../lib/constants";
import { useDocumentTitle } from "../lib/useApi";

type DemoRole = "community" | "professional";

export default function Login() {
  useDocumentTitle("Sign in");
  const { user, loading: authLoading, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const demoParam = searchParams.get("demo");
  const next = searchParams.get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filledRole, setFilledRole] = useState<DemoRole | null>(null);

  useEffect(() => {
    if (!authLoading && user) navigate(user.role === "professional" ? "/pro" : "/home", { replace: true });
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (demoParam === "community" || demoParam === "professional") {
      fillDemo(demoParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoParam]);

  const fillDemo = (role: DemoRole) => {
    const account = role === "community" ? DEMO_ACCOUNTS.community : DEMO_ACCOUNTS.professional;
    setEmail(account.email);
    setPassword(account.password);
    setFilledRole(role);
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const data = await login(email.trim(), password);
      const isPro = data.user.role === "professional";
      const canUseNext =
        next &&
        ((next.startsWith("/pro") && isPro) || (!next.startsWith("/pro") && !isPro));
      navigate(canUseNext ? next : data.redirect || (isPro ? "/pro" : "/home"), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Return to the canopy."
      description="Sign in to check your trees, follow professional updates, and keep your observations current."
      footer={
        <p>
          New to AshGuard? <Link to="/register">Create a community account</Link> ·{" "}
          <Link to="/professional/access">Professional access</Link>
        </p>
      }
    >
      <div className="demo-fill-block">
        <div className="demo-fill-head">
          <span><Sparkles size={15} /> Pilot demo accounts</span>
          <small>Sample workspace — no real personal data</small>
        </div>
        <div className="demo-fill-grid">
          {(["community", "professional"] as DemoRole[]).map((role) => {
            const account = role === "community" ? DEMO_ACCOUNTS.community : DEMO_ACCOUNTS.professional;
            return (
              <button
                type="button"
                key={role}
                className={`demo-account ${filledRole === role ? "is-selected" : ""}`}
                onClick={() => fillDemo(role)}
              >
                <span className={`demo-account-role role-${role}`}>{role === "community" ? "Community" : "Professional"}</span>
                <strong>{account.name}</strong>
                <span>{account.role}</span>
                <small>{account.email}</small>
              </button>
            );
          })}
        </div>
        {filledRole ? (
          <p className="demo-fill-note">
            Demo credentials filled. Press <strong>Sign in</strong> to enter the pilot workspace.
          </p>
        ) : null}
      </div>

      <form className="auth-form" onSubmit={(event) => void handleSubmit(event)}>
        {error ? (
          <div className="form-error" role="alert">
            {error}
          </div>
        ) : null}
        <label className="field">
          <span className="field-label">Email address</span>
          <span className="input-with-icon">
            <Mail size={17} />
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.org"
              required
            />
          </span>
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <span className="input-with-icon input-with-action">
            <KeyRound size={17} />
            <input
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Your password"
              required
            />
            <button
              type="button"
              className="input-action"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </label>
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
          {submitting ? <><Spinner size={17} /> Signing in…</> : "Sign in"}
        </button>
      </form>

      <div className="auth-security-note">
        <ShieldCheck size={16} />
        <span>Sessions are stored in a secure, HttpOnly cookie. Your password is never stored in plain text.</span>
      </div>
    </AuthShell>
  );
}
