import { Eye, EyeOff, KeyRound, Mail, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { errorMessage } from "../api";
import AuthShell from "../components/AuthShell";
import { Spinner } from "../components/Loading";
import { useAuth } from "../context/AuthContext";
import { useDocumentTitle } from "../lib/useApi";

export default function Register() {
  useDocumentTitle("Join AshGuard");
  const { user, loading: authLoading, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [city, setCity] = useState("");
  const [teamCode, setTeamCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) navigate(user.role === "professional" ? "/pro" : "/home", { replace: true });
  }, [authLoading, user, navigate]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        city: city.trim(),
        teamCode: teamCode.trim() || undefined,
      });
      navigate("/home", { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Join the community watch"
      title="Put your neighborhood on the map."
      description="Create an account to register ash trees, add photo observations, and follow what happens after a report reaches a professional."
      footer={
        <p>
          Already watching? <Link to="/login">Sign in</Link> ·{" "}
          Are you a forestry professional? <Link to="/professional/access">Request access</Link>
        </p>
      }
    >
      <form className="auth-form" onSubmit={(event) => void handleSubmit(event)}>
        {error ? <div className="form-error" role="alert">{error}</div> : null}
        <label className="field">
          <span className="field-label">Your name</span>
          <span className="input-with-icon">
            <UserRound size={17} />
            <input
              type="text"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="How your neighbors know you"
              required
              minLength={2}
              maxLength={80}
            />
          </span>
        </label>
        <div className="form-grid two">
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
            <span className="field-label">City or neighborhood</span>
            <input
              type="text"
              autoComplete="address-level2"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              placeholder="Minneapolis, MN"
              maxLength={100}
            />
          </label>
        </div>
        <div className="form-grid two">
          <label className="field">
            <span className="field-label">Password</span>
            <span className="input-with-icon input-with-action">
              <KeyRound size={17} />
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
                required
                minLength={8}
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
          <label className="field">
            <span className="field-label">Confirm password</span>
            <span className="input-with-icon">
              <KeyRound size={17} />
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                placeholder="Repeat password"
                required
                minLength={8}
              />
            </span>
          </label>
        </div>
        <label className="field">
          <span className="field-label">School or club team code <span className="optional">Optional</span></span>
          <input
            type="text"
            value={teamCode}
            onChange={(event) => setTeamCode(event.target.value.toUpperCase())}
            placeholder="e.g. NORTHFIELD"
            maxLength={40}
          />
          <span className="field-hint">Have a team code from a school club? Enter it to join their leaderboard. Demo codes include NORTHFIELD, RIVERBEND, or CEDARCREEK.</span>
        </label>
        <p className="auth-terms">
          By creating an account, you agree to keep observations honest, avoid trespassing, and respect
          location privacy. AshGuard is a pilot; sample workspace data is demonstration material.
        </p>
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
          {submitting ? <><Spinner size={17} /> Creating your account…</> : "Create community account"}
        </button>
      </form>
    </AuthShell>
  );
}
