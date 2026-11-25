import { BriefcaseBusiness, Eye, EyeOff, KeyRound, Mail, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { errorMessage } from "../api";
import AuthShell from "../components/AuthShell";
import { Spinner } from "../components/Loading";
import { useAuth } from "../context/AuthContext";
import { useConfig } from "../context/ConfigContext";
import { useDocumentTitle } from "../lib/useApi";

export default function ProfessionalAccess() {
  useDocumentTitle("Professional access");
  const { user, loading: authLoading, registerProfessional } = useAuth();
  const { config, loading: configLoading } = useConfig();
  const navigate = useNavigate();
  const organizations = config?.organizations ?? [];
  const activeOrganizations = organizations.filter((org) => org.reportsEnabled);
  const [organizationId, setOrganizationId] = useState<number | "">("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [title, setTitle] = useState("");
  const [city, setCity] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) navigate(user.role === "professional" ? "/pro" : "/home", { replace: true });
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (!organizationId && activeOrganizations.length) {
      const hennepin = activeOrganizations.find((org) => org.name.toLowerCase().includes("hennepin"));
      setOrganizationId(hennepin?.id ?? activeOrganizations[0].id);
    }
  }, [activeOrganizations, organizationId]);

  const fillDemoInvite = () => {
    const hennepin = activeOrganizations.find((org) => org.name.toLowerCase().includes("hennepin"));
    if (hennepin) setOrganizationId(hennepin.id);
    setAccessCode("ASH-PRO-2026");
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!organizationId) {
      setError("Choose your organization.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await registerProfessional({
        name: name.trim(),
        email: email.trim(),
        password,
        organizationId: Number(organizationId),
        accessCode: accessCode.trim(),
        title: title.trim(),
        city: city.trim(),
      });
      navigate("/pro", { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Professional workspace"
      title="Respond with the full picture."
      description="Approved professionals can triage community reports, schedule inspections, publish public findings, and keep tree records current for their service area."
      footer={
        <p>
          Not a professional? <Link to="/register">Join as a community member</Link> ·{" "}
          <Link to="/login">Sign in</Link>
        </p>
      }
    >
      <div className="pro-access-intro">
        <span className="pro-access-icon"><ShieldCheck size={21} /></span>
        <div>
          <strong>Invitation-only pilot</strong>
          <p>
            Professional accounts require an organization access code. In this prototype, invited accounts are
            granted certified reviewer status; a real deployment would verify credentials separately.
          </p>
        </div>
      </div>

      <form className="auth-form" onSubmit={(event) => void handleSubmit(event)}>
        {error ? <div className="form-error" role="alert">{error}</div> : null}
        <label className="field">
          <span className="field-label">Professional organization</span>
          <select
            value={organizationId}
            onChange={(event) => setOrganizationId(event.target.value ? Number(event.target.value) : "")}
            required
            disabled={configLoading}
          >
            <option value="">Select an organization</option>
            {organizations.map((org) => (
              <option key={org.id} value={org.id} disabled={!org.reportsEnabled}>
                {org.name}{org.reportsEnabled ? "" : " — reports paused"}
              </option>
            ))}
          </select>
          {configLoading ? <span className="field-hint">Loading organizations…</span> : null}
        </label>
        <div className="form-grid two">
          <label className="field">
            <span className="field-label">Full name</span>
            <span className="input-with-icon">
              <UserRound size={17} />
              <input
                type="text"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Dr. River Ellis"
                required
                minLength={2}
                maxLength={80}
              />
            </span>
          </label>
          <label className="field">
            <span className="field-label">Role or title</span>
            <span className="input-with-icon">
              <BriefcaseBusiness size={17} />
              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Urban forester"
                maxLength={120}
              />
            </span>
          </label>
        </div>
        <div className="form-grid two">
          <label className="field">
            <span className="field-label">Work email</span>
            <span className="input-with-icon">
              <Mail size={17} />
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@organization.org"
                required
              />
            </span>
          </label>
          <label className="field">
            <span className="field-label">City</span>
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
        <label className="field">
          <span className="field-label">Organization access code</span>
          <span className="input-with-icon">
            <KeyRound size={17} />
            <input
              type="text"
              value={accessCode}
              onChange={(event) => setAccessCode(event.target.value)}
              placeholder="Provided by your organization"
              required
            />
          </span>
          <span className="field-hint">
            Demo invite code for Hennepin Urban Forest Alliance: <code>ASH-PRO-2026</code>
          </span>
        </label>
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

        <button type="button" className="demo-invite-button" onClick={fillDemoInvite}>
          <Sparkles size={16} />
          <span>
            <strong>Use the pilot invite code</strong>
            <small>Fills the Hennepin organization and its demo access code</small>
          </span>
        </button>

        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting || configLoading}>
          {submitting ? <><Spinner size={17} /> Creating professional account…</> : "Create professional account"}
        </button>
      </form>
    </AuthShell>
  );
}
