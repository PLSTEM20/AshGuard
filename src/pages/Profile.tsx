import {
  Bell,
  Camera,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Mail,
  MapPin,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sprout,
  Trees,
  UserRound,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../api";
import Avatar from "../components/Avatar";
import PageHeader from "../components/PageHeader";
import { Spinner } from "../components/Loading";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { cx, formatDate } from "../lib/format";
import { useApiData, useDocumentTitle } from "../lib/useApi";
import type { RewardsData, User } from "../types";

export default function Profile() {
  useDocumentTitle("Profile");
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const rewards = useApiData<RewardsData>("/api/rewards");

  const [name, setName] = useState(user?.name || "");
  const [city, setCity] = useState(user?.city || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [teamCode, setTeamCode] = useState("");
  const [notifyReports, setNotifyReports] = useState(user?.notifyReports ?? true);
  const [notifyMissions, setNotifyMissions] = useState(user?.notifyMissions ?? true);
  const [notifyCommunity, setNotifyCommunity] = useState(user?.notifyCommunity ?? true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordDone, setPasswordDone] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setCity(user.city || "");
    setBio(user.bio || "");
    setNotifyReports(user.notifyReports);
    setNotifyMissions(user.notifyMissions);
    setNotifyCommunity(user.notifyCommunity);
  }, [user]);

  if (!user) return null;

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setSavingProfile(true);
    setProfileError(null);
    try {
      const result = await api.patch<{ user: User }>("/api/auth/profile", {
        name,
        city,
        bio,
        teamCode,
        notifyReports,
        notifyMissions,
        notifyCommunity,
      });
      setUser(result.user);
      setTeamCode("");
      showToast({ title: "Profile saved", message: "Your account details and preferences are up to date.", tone: "success" });
    } catch (err) {
      setProfileError(errorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordDone(false);
    if (newPassword !== confirmPassword) {
      setPasswordError("The new passwords do not match.");
      return;
    }
    setSavingPassword(true);
    setPasswordError(null);
    try {
      await api.post<{ message: string }>("/api/auth/password", {
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordDone(true);
      showToast({
        title: "Password updated",
        message: "Other sessions were signed out. This session remains active.",
        tone: "success",
      });
    } catch (err) {
      setPasswordError(errorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  const earnedBadges = rewards.data?.badges.filter((badge) => badge.earned) || [];

  return (
    <div className="profile-page">
      <PageHeader
        eyebrow="Account & preferences"
        title="Your corner of the canopy."
        description="Keep your contact details current, choose which updates reach you, and review how location privacy works on your account."
        actions={<Link to="/my-trees" className="btn btn-secondary"><Trees size={16} /> My trees</Link>}
      />

      <section className="profile-hero">
        <div className="profile-identity">
          <Avatar name={user.name} color={user.avatarColor} size="xl" ring />
          <div>
            <span className="eyebrow">Community steward</span>
            <h2>{user.name}</h2>
            <p><Mail size={14} /> {user.email}</p>
            <p><MapPin size={14} /> {user.city || "City not added"}</p>
          </div>
        </div>
        <div className="profile-hero-stats">
          <div><strong>{user.points.toLocaleString()}</strong><span>steward points</span></div>
          <div><strong>{earnedBadges.length}</strong><span>badges earned</span></div>
          <div><strong>{user.teamName || "—"}</strong><span>{user.teamSchool || "Independent steward"}</span></div>
        </div>
        <div className="profile-member-since">
          <Sparkles size={16} />
          <span>Watching since {formatDate(user.createdAt)}</span>
        </div>
      </section>

      <div className="profile-layout">
        <div className="profile-main">
          <section className="profile-card">
            <div className="profile-card-head">
              <span className="profile-card-icon"><UserRound size={20} /></span>
              <div>
                <h2>Your details</h2>
                <p>These details help professionals understand who submitted an observation.</p>
              </div>
            </div>
            <form className="profile-form" onSubmit={(event) => void saveProfile(event)}>
              {profileError ? <div className="form-error" role="alert">{profileError}</div> : null}
              <div className="form-grid two">
                <label className="field">
                  <span className="field-label">Full name</span>
                  <input type="text" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} />
                </label>
                <label className="field">
                  <span className="field-label">City or neighborhood</span>
                  <input type="text" value={city} onChange={(event) => setCity(event.target.value)} maxLength={100} placeholder="Minneapolis, MN" />
                </label>
              </div>
              <label className="field">
                <span className="field-label">About you <span className="optional">Optional</span></span>
                <textarea
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                  rows={4}
                  maxLength={600}
                  placeholder="What draws you to the neighborhood canopy? A sentence is plenty."
                />
                <span className="field-hint">{bio.length}/600 · Shown with your observations.</span>
              </label>
              <label className="field">
                <span className="field-label">School or club team <span className="optional">Optional</span></span>
                <input
                  type="text"
                  value={teamCode}
                  onChange={(event) => setTeamCode(event.target.value.toUpperCase())}
                  placeholder={user.teamName ? `Current: ${user.teamName} · enter a new code to switch` : "Enter a team code"}
                  maxLength={40}
                />
                <span className="field-hint">
                  Demo team codes: NORTHFIELD, RIVERBEND, CEDARCREEK. Leave blank to stay on your current team. Switching teams moves future team points.
                </span>
              </label>

              <div className="profile-notify-block">
                <h3><Bell size={17} /> Notification preferences</h3>
                <label className="toggle-row">
                  <span>
                    <strong>Report status updates</strong>
                    <small>When a professional moves a report or publishes a finding.</small>
                  </span>
                  <input type="checkbox" checked={notifyReports} onChange={(event) => setNotifyReports(event.target.checked)} />
                  <i aria-hidden="true" />
                </label>
                <label className="toggle-row">
                  <span>
                    <strong>Mission and badge reminders</strong>
                    <small>Useful next actions near the season and your current missions.</small>
                  </span>
                  <input type="checkbox" checked={notifyMissions} onChange={(event) => setNotifyMissions(event.target.checked)} />
                  <i aria-hidden="true" />
                </label>
                <label className="toggle-row">
                  <span>
                    <strong>Community and restoration events</strong>
                    <small>Planting days, invasive removal, and school canopy challenges.</small>
                  </span>
                  <input type="checkbox" checked={notifyCommunity} onChange={(event) => setNotifyCommunity(event.target.checked)} />
                  <i aria-hidden="true" />
                </label>
              </div>

              <div className="profile-form-actions">
                <span className="field-hint">Changes apply to future notifications and public attributions.</span>
                <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                  {savingProfile ? <><Spinner size={16} /> Saving…</> : <><Check size={16} /> Save profile</>}
                </button>
              </div>
            </form>
          </section>

          <section className="profile-card">
            <div className="profile-card-head">
              <span className="profile-card-icon"><KeyRound size={20} /></span>
              <div>
                <h2>Password & sessions</h2>
                <p>Passwords are stored as salted scrypt hashes. AshGuard never stores them in plain text.</p>
              </div>
            </div>
            <form className="profile-form" onSubmit={(event) => void savePassword(event)}>
              {passwordError ? <div className="form-error" role="alert">{passwordError}</div> : null}
              {passwordDone ? <div className="form-success" role="status"><Check size={16} /> Password changed. Other sessions were signed out.</div> : null}
              <label className="field">
                <span className="field-label">Current password</span>
                <span className="input-with-icon input-with-action">
                  <LockKeyhole size={17} />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="input-action"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? "Hide passwords" : "Show passwords"}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </span>
              </label>
              <div className="form-grid two">
                <label className="field">
                  <span className="field-label">New password</span>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </label>
                <label className="field">
                  <span className="field-label">Confirm new password</span>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </label>
              </div>
              <div className="profile-form-actions">
                <span className="field-hint">At least 8 characters. Other devices will need to sign in again.</span>
                <button type="submit" className="btn btn-primary" disabled={savingPassword}>
                  {savingPassword ? <><Spinner size={16} /> Updating…</> : "Change password"}
                </button>
              </div>
            </form>
          </section>
        </div>

        <aside className="profile-side">
          <section className="side-card profile-privacy-card">
            <span className="side-card-icon"><ShieldCheck size={18} /></span>
            <h3>How privacy works</h3>
            <p>
              AshGuard stores the exact point you choose, but the community map only shows an approximate area for
              restricted trees. Exact coordinates and private photos are limited to you and authorized professionals
              from the organization covering the tree.
            </p>
            <ul className="plain-check-list">
              <li><Check size={14} /> Camera and location ask first.</li>
              <li><Check size={14} /> Private addresses are never published.</li>
              <li><Check size={14} /> Photos are served through authenticated routes.</li>
              <li><Check size={14} /> Only certified pros can confirm EAB.</li>
            </ul>
            <Link to="/map" className="btn btn-secondary btn-sm btn-block">See the community map <ChevronRight size={14} /></Link>
          </section>

          <section className="side-card profile-badges-card">
            <div className="side-card-head">
              <span className="side-card-icon warm"><Sprout size={18} /></span>
              <span>Your badge shelf</span>
              <Link to="/rewards" aria-label="Open rewards"><ChevronRight size={16} /></Link>
            </div>
            {earnedBadges.length ? (
              <div className="profile-badge-list">
                {earnedBadges.map((badge) => (
                  <span key={badge.id} className="profile-badge" style={{ "--badge-color": badge.color } as React.CSSProperties}>
                    <i>{badge.name.charAt(0)}</i>
                    {badge.name}
                  </span>
                ))}
              </div>
            ) : (
              <p className="side-empty">Add a useful observation to start earning badges.</p>
            )}
            <div className="profile-points-line">
              <span>Balance</span>
              <strong>{user.points.toLocaleString()} pts</strong>
            </div>
            <Link to="/rewards" className="text-link small">Open rewards <ChevronRight size={13} /></Link>
          </section>

          <section className="side-card profile-team-card">
            <span className="side-card-icon"><Trees size={18} /></span>
            <h3>{user.teamName || "No team yet"}</h3>
            <p>{user.teamSchool || "Join a school or club team with a team code to share a leaderboard with neighbors."}</p>
            {user.teamName ? (
              <Link to="/rewards" className="text-link small">View the school leaderboard <ChevronRight size={13} /></Link>
            ) : null}
          </section>

          <div className="side-tip">
            <Settings2 size={16} />
            <p>Need to correct a tree record? Open the tree profile and add a new observation rather than editing history. Professional findings cannot be edited by community accounts.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
