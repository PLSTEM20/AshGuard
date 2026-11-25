import {
  ArrowRight,
  Award,
  Bell,
  CalendarClock,
  Camera,
  ChevronRight,
  Flame,
  Gift,
  Leaf,
  MapPin,
  MessageCircle,
  ScanLine,
  ShieldCheck,
  Sprout,
  Target,
  TreeDeciduous,
  Trees,
  Trophy,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import EmptyState, { ErrorState } from "../components/EmptyState";
import { PageLoader } from "../components/Loading";
import SectionHeading from "../components/SectionHeading";
import TreeCard from "../components/TreeCard";
import TreeFace from "../components/TreeFace";
import { ReportStatusBadge, PriorityBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { useApiData, useDocumentTitle } from "../lib/useApi";
import { firstName, formatShortDate, relativeTime } from "../lib/format";
import type { CommunityDashboard, Mission } from "../types";

const missionIcons: Record<string, typeof ScanLine> = {
  scan: ScanLine,
  camera: Camera,
  revisit: TreeDeciduous,
  shield: ShieldCheck,
  sprout: Sprout,
  alert: Leaf,
  users: Users,
  ruler: Target,
};

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function MissionRow({ mission }: { mission: Mission }) {
  const Icon = missionIcons[mission.icon] || Leaf;
  const percent = Math.min(100, Math.round((mission.progress / mission.target) * 100));
  return (
    <article className="mission-mini">
      <span className="mission-mini-icon"><Icon size={19} /></span>
      <div className="mission-mini-copy">
        <div className="mission-mini-top">
          <strong>{mission.title}</strong>
          <span>+{mission.points} pts</span>
        </div>
        <p>{mission.description}</p>
        <div className="mission-progress-row">
          <div className="progress-track"><span style={{ width: `${percent}%` }} /></div>
          <small>{mission.progress}/{mission.target}</small>
        </div>
      </div>
      <Link to={mission.ctaLink} className="mission-mini-cta" aria-label={mission.ctaLabel}>
        <ChevronRight size={17} />
      </Link>
    </article>
  );
}

export default function Home() {
  useDocumentTitle("Home");
  const { user } = useAuth();
  const { data, loading, error, reload } = useApiData<CommunityDashboard>("/api/dashboard/community");

  if (loading) return <PageLoader label="Reading the neighborhood canopy…" />;
  if (error || !data) {
    return (
      <ErrorState
        title="The dashboard could not be loaded"
        message={error || "Please try again."}
        action={<button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>}
      />
    );
  }

  const activeChallenge = data.challenges[0] || null;
  const importantTrees = data.priorityTrees.slice(0, 2);
  const unreadNotifications = data.notifications.filter((item) => !item.read).slice(0, 3);

  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="home-hero-copy">
          <span className="home-hero-kicker">
            <span className="pilot-pill-dot" /> {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
          </span>
          <h1>
            {greeting()}, {firstName(user?.name || "neighbor")}.
            <span>The canopy is counting on you.</span>
          </h1>
          <p>
            {data.stats.treesMonitored
              ? `You are watching ${data.stats.treesMonitored} tree${data.stats.treesMonitored === 1 ? "" : "s"} and helping ${data.community.trees} local ash stay visible. A fresh photo is the most useful thing you can add today.`
              : "Start with one ash tree near home or on your walk. A baseline photo is enough to begin watching it over time."}
          </p>
          <div className="home-hero-actions">
            <Link to="/scan" className="btn btn-primary btn-lg">
              <ScanLine size={18} /> Scan a tree
            </Link>
            <Link to="/map" className="btn btn-secondary btn-lg">
              <MapPin size={17} /> Open the map
            </Link>
          </div>
          <div className="home-hero-note">
            <ShieldCheck size={15} />
            <span>AI screening is preliminary. Only a certified professional can confirm EAB.</span>
          </div>
        </div>
        <div className="home-hero-art" aria-hidden="true">
          <div className="home-hero-sun" />
          <TreeFace expression="happy" color="#2a6442" size={92} />
          <span className="home-hero-art-leaf leaf-one" />
          <span className="home-hero-art-leaf leaf-two" />
          <span className="home-hero-art-leaf leaf-three" />
        </div>
      </section>

      <section className="stat-grid home-stats" aria-label="Your watch summary">
        <Link to="/my-trees" className="stat-card">
          <span className="stat-icon"><Trees size={19} /></span>
          <div><strong>{data.stats.treesMonitored}</strong><span>Trees you watch</span></div>
          <small>{data.stats.registered} registered</small>
        </Link>
        <Link to="/my-trees?tab=reports" className="stat-card">
          <span className="stat-icon"><MessageCircle size={19} /></span>
          <div><strong>{data.stats.openReports}</strong><span>Open reports</span></div>
          <small>{data.stats.verifiedReviews} professionally reviewed</small>
        </Link>
        <Link to="/rewards" className="stat-card">
          <span className="stat-icon"><Award size={19} /></span>
          <div><strong>{data.stats.points.toLocaleString()}</strong><span>Steward points</span></div>
          <small>Ranked for useful action</small>
        </Link>
        <Link to="/rewards" className="stat-card stat-card-streak">
          <span className="stat-icon"><Flame size={19} /></span>
          <div><strong>{data.stats.streak}</strong><span>Day streak</span></div>
          <small>{data.stats.badges} badges earned</small>
        </Link>
      </section>

      <div className="dashboard-grid">
        <div className="dashboard-main">
          <section className="dashboard-section">
            <SectionHeading
              title="Trees that need a closer look"
              description="Priority is based on community observations and professional review — not a diagnosis."
              action={<Link to="/map?filter=warning" className="text-link">View map <ArrowRight size={15} /></Link>}
            />
            {importantTrees.length ? (
              <div className="home-tree-grid">
                {importantTrees.map((tree) => <TreeCard key={tree.id} tree={tree} to={`/trees/${tree.id}`} compact />)}
              </div>
            ) : (
              <EmptyState
                icon={Trees}
                title="No priority trees right now"
                description="Your watchlist has no warning or inspection-status trees. That can change with a single observation."
                action={<Link to="/scan" className="btn btn-secondary btn-sm">Add an observation</Link>}
              />
            )}
          </section>

          <section className="dashboard-section">
            <SectionHeading
              title="Your next useful actions"
              description="Missions reward verified observations, revisits, and restoration work."
              action={<Link to="/rewards" className="text-link">All missions <ArrowRight size={15} /></Link>}
            />
            {data.missions.length ? (
              <div className="mission-mini-list">
                {data.missions.map((mission) => <MissionRow key={mission.id} mission={mission} />)}
              </div>
            ) : (
              <EmptyState icon={Trophy} title="All current missions are complete" description="New missions appear as the season changes. Keep adding seasonal observations." />
            )}
          </section>

          <section className="dashboard-section">
            <SectionHeading
              title="Your report updates"
              description="Reports follow a transparent path from submission to professional action."
              action={<Link to="/my-trees?tab=reports" className="text-link">All reports <ArrowRight size={15} /></Link>}
            />
            {data.myReports.length ? (
              <div className="report-summary-list">
                {data.myReports.map((report) => (
                  <Link
                    key={report.id}
                    to={`/trees/${report.treeId}?report=${report.id}`}
                    className="report-summary-row"
                  >
                    <span className="report-summary-icon"><ClipboardIcon /></span>
                    <div className="report-summary-copy">
                      <div className="report-summary-top">
                        <span className="mono-label">{report.ticket}</span>
                        <ReportStatusBadge status={report.status} />
                      </div>
                      <strong>{report.title}</strong>
                      <span className="report-summary-meta">
                        {report.treeCode} · Updated {relativeTime(report.updatedAt)}
                        {report.deliveryStatus === "undelivered" ? " · Not delivered to an organization" : ""}
                      </span>
                    </div>
                    <PriorityBadge priority={report.priority} />
                    <ChevronRight size={17} className="report-summary-chevron" />
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={MessageCircle}
                title="No reports yet"
                description="If a photo screening raises concern, you can send a report with context to the organization that covers the tree."
                action={<Link to="/scan" className="btn btn-secondary btn-sm">Scan a tree</Link>}
              />
            )}
          </section>
        </div>

        <aside className="dashboard-side">
          <section className="impact-card">
            <span className="impact-kicker"><Users size={15} /> Community pulse</span>
            <h2>{data.community.trees} ash trees in the shared record</h2>
            <p>Every observation adds context for neighbors and the professionals watching the same area.</p>
            <div className="impact-stats">
              <div><strong>{data.community.observations}</strong><span>observations</span></div>
              <div><strong>{data.community.activeReports}</strong><span>active reports</span></div>
              <div><strong>{data.community.confirmed}</strong><span>confirmed EAB</span></div>
              <div><strong>{data.community.restoration}</strong><span>restoration actions</span></div>
            </div>
            <div className="impact-actions">
              <Link to="/map" className="btn btn-light btn-sm">Explore trees <ArrowRight size={15} /></Link>
              <Link to="/restoration" className="impact-text-link">Restoration <ArrowRight size={14} /></Link>
            </div>
          </section>

          {activeChallenge ? (
            <section className="side-card challenge-side-card">
              <div className="side-card-head">
                <span className="side-card-icon"><Trophy size={18} /></span>
                <span>Active challenge</span>
                <Link to="/rewards" aria-label="View challenge"><ChevronRight size={16} /></Link>
              </div>
              <h3>{activeChallenge.title}</h3>
              <p>{activeChallenge.description}</p>
              <div className="challenge-progress-line">
                <span>{activeChallenge.percent}%</span>
                <div className="progress-track"><span style={{ width: `${activeChallenge.percent}%` }} /></div>
              </div>
              <div className="challenge-side-meta">
                <span>{activeChallenge.userProgress} / {activeChallenge.goal}</span>
                <span>{activeChallenge.rewardPoints ? `+${activeChallenge.rewardPoints} pts` : "School leaderboard"}</span>
              </div>
            </section>
          ) : null}

          <section className="side-card streak-side-card">
            <div className="side-card-head">
              <span className="side-card-icon warm"><Flame size={18} /></span>
              <span>Your rhythm</span>
              <Link to="/rewards" aria-label="View rewards"><ChevronRight size={16} /></Link>
            </div>
            <div className="streak-number"><strong>{data.stats.streak}</strong><span>day streak</span></div>
            <p>{data.stats.streak ? "A small, useful check-in keeps the watch alive. One photo or restoration note counts." : "Add a useful observation today to start a streak."}</p>
            <Link to="/scan" className="btn btn-secondary btn-sm btn-block">Keep the streak going</Link>
          </section>

          <section className="side-card updates-side-card">
            <div className="side-card-head">
              <span className="side-card-icon"><Bell size={18} /></span>
              <span>Latest updates</span>
              <Link to="/notifications" aria-label="View all notifications"><ChevronRight size={16} /></Link>
            </div>
            {unreadNotifications.length ? (
              <div className="side-updates-list">
                {unreadNotifications.map((notification) => (
                  <Link to={notification.link || "/notifications"} className="side-update" key={notification.id}>
                    <span className={`side-update-dot category-${notification.category}`} />
                    <div>
                      <strong>{notification.title}</strong>
                      <span>{relativeTime(notification.createdAt)} · {notification.category}</span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="side-empty">You are all caught up. New professional updates and mission notes will appear here.</p>
            )}
            <Link to="/notifications" className="text-link small">Open notifications <ArrowRight size={14} /></Link>
          </section>

          <section className="restoration-side-card">
            <div className="restoration-side-art" aria-hidden="true">
              <Sprout size={28} />
              <span />
              <span />
            </div>
            <span className="restoration-side-kicker">Grow the next canopy</span>
            <h3>Restoration is part of the watch.</h3>
            <p>Log native plantings, map invasive patches, or join a community planting day.</p>
            <Link to="/restoration" className="btn btn-secondary btn-sm btn-block">Open restoration <ArrowRight size={15} /></Link>
          </section>

          <div className="side-tip">
            <CalendarClock size={16} />
            <p>Stay on public paths and ask before photographing a tree in a private yard. Your safety and privacy come first.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ClipboardIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="4" width="14" height="17" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <path d="M9 4.5h6M9 10h6M9 14h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
