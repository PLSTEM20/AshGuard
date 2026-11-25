import {
  Award,
  BadgeCheck,
  CalendarDays,
  Camera,
  Check,
  ChevronRight,
  Compass,
  Crown,
  Flame,
  Flower2,
  Gift,
  Leaf,
  LockKeyhole,
  Medal,
  Ruler,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  Sprout,
  Target,
  TreeDeciduous,
  Trees,
  Trophy,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import EmptyState, { ErrorState } from "../components/EmptyState";
import { PageLoader } from "../components/Loading";
import PageHeader from "../components/PageHeader";
import SectionHeading from "../components/SectionHeading";
import Avatar from "../components/Avatar";
import { useApiData, useDocumentTitle } from "../lib/useApi";
import { countdown, cx, formatDate, relativeTime } from "../lib/format";
import type { Badge, Challenge, Mission, RewardsData } from "../types";

const missionIcons: Record<string, typeof ScanLine> = {
  scan: ScanLine,
  camera: Camera,
  revisit: TreeDeciduous,
  shield: ShieldCheck,
  sprout: Sprout,
  alert: Leaf,
  users: Users,
  ruler: Ruler,
};

const badgeIcons: Record<string, typeof Award> = {
  compass: Compass,
  search: Search,
  shield: ShieldCheck,
  flower: Flower2,
  trees: Trees,
};

function missionTarget(mission: Mission) {
  return Math.max(1, mission.target);
}

function ChallengeCard({ challenge, featured = false }: { challenge: Challenge; featured?: boolean }) {
  return (
    <article className={cx("challenge-card", featured && "challenge-card-featured")}>
      <div className="challenge-card-top">
        <span className="challenge-kind">{challenge.type === "school" ? "School challenge" : challenge.type === "restoration" ? "Restoration" : "Community"}</span>
        <span className="challenge-countdown"><CalendarDays size={14} /> {countdown(challenge.endsAt)}</span>
      </div>
      <h3>{challenge.title}</h3>
      <p>{challenge.description}</p>
      <div className="challenge-progress-block">
        <div className="challenge-progress-labels">
          <span>{challenge.userProgress.toLocaleString()} / {challenge.goal.toLocaleString()} {challenge.metric}</span>
          <strong>{challenge.percent}%</strong>
        </div>
        <div className="progress-track large"><span style={{ width: `${challenge.percent}%` }} /></div>
      </div>
      <div className="challenge-card-foot">
        <span><Users size={14} /> {challenge.overallProgress.toLocaleString()} community total</span>
        {challenge.rewardPoints ? <span className="challenge-reward"><Sparkles size={14} /> +{challenge.rewardPoints} pts</span> : <span className="challenge-reward"><Trophy size={14} /> School leaderboard</span>}
      </div>
    </article>
  );
}

function MissionCard({ mission }: { mission: Mission }) {
  const Icon = missionIcons[mission.icon] || Leaf;
  const percent = Math.min(100, Math.round((mission.progress / missionTarget(mission)) * 100));
  return (
    <article className={cx("mission-card", mission.completed && "is-complete")}>
      <div className="mission-card-head">
        <span className="mission-icon"><Icon size={21} /></span>
        <div>
          <span className="mission-kind">{mission.type}</span>
          <h3>{mission.title}</h3>
        </div>
        <span className="mission-points">{mission.completed ? <Check size={14} /> : `+${mission.points}`}{mission.completed ? " Done" : " pts"}</span>
      </div>
      <p>{mission.description}</p>
      <div className="mission-progress-row">
        <div className="progress-track"><span style={{ width: `${percent}%` }} /></div>
        <small>{Math.min(mission.progress, mission.target)}/{mission.target}</small>
      </div>
      <div className="mission-card-foot">
        {mission.completed ? (
          <span className="mission-complete"><BadgeCheck size={15} /> Completed {mission.completedAt ? formatDate(mission.completedAt) : ""}</span>
        ) : (
          <span className="mission-next"><Target size={15} /> {mission.target - mission.progress} to go</span>
        )}
        <Link to={mission.ctaLink} className="btn btn-secondary btn-sm">
          {mission.ctaLabel} <ChevronRight size={14} />
        </Link>
      </div>
    </article>
  );
}

function BadgeTile({ badge }: { badge: Badge }) {
  const Icon = badgeIcons[badge.icon] || Award;
  return (
    <article className={cx("badge-tile", badge.earned ? "is-earned" : "is-locked")} style={{ "--badge-color": badge.color } as React.CSSProperties}>
      <span className="badge-medallion">
        {badge.earned ? <Icon size={27} /> : <LockKeyhole size={20} />}
      </span>
      <div>
        <strong>{badge.name}</strong>
        <p>{badge.description}</p>
        <span>{badge.earned ? `Earned ${badge.awardedAt ? formatDate(badge.awardedAt) : ""}` : badge.criteria}</span>
      </div>
    </article>
  );
}

export default function Rewards() {
  useDocumentTitle("Rewards");
  const { data, loading, error, reload } = useApiData<RewardsData>("/api/rewards");
  const [board, setBoard] = useState<"people" | "teams">("people");

  const streakDays = useMemo(() => {
    if (!data) return [];
    const active = new Set(data.streak.days);
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));
      const key = date.toISOString().slice(0, 10);
      return {
        key,
        label: date.toLocaleDateString(undefined, { weekday: "narrow" }),
        active: active.has(key),
        today: index === 6,
      };
    });
  }, [data]);

  if (loading) return <PageLoader label="Tallying useful work, not noise…" />;
  if (error || !data) {
    return (
      <ErrorState
        title="Rewards could not be loaded"
        message={error || "Please try again."}
        action={<button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>}
      />
    );
  }

  const earnedBadges = data.badges.filter((badge) => badge.earned).length;

  return (
    <div className="rewards-page">
      <PageHeader
        eyebrow="Stewardship rewards"
        title="Points for care. Not for alarm."
        description="AshGuard rewards useful photographs, tree registrations, restoration work, and reports that reach professional review. Filing an unverified infestation claim earns nothing."
        actions={<Link to="/scan" className="btn btn-primary"><ScanLine size={17} /> Make a useful observation</Link>}
      />

      <section className="rewards-hero">
        <div className="rewards-hero-main">
          <div className="rewards-points-orb"><Sprout size={30} /></div>
          <div>
            <span className="rewards-hero-eyebrow">Your steward balance</span>
            <strong className="rewards-points-value">{data.points.toLocaleString()}</strong>
            <span className="rewards-points-label">points · rank #{data.rank} among community stewards</span>
          </div>
        </div>
        <div className="rewards-hero-stats">
          <div><Flame size={19} /><strong>{data.streak.current}</strong><span>day streak</span></div>
          <div><Award size={19} /><strong>{earnedBadges}</strong><span>badges earned</span></div>
          <div><Users size={19} /><strong>{data.team?.points.toLocaleString() || "—"}</strong><span>{data.team?.name || "No team yet"}</span></div>
        </div>
        <Link to="#missions" className="rewards-hero-cta">Choose your next action <ChevronRight size={17} /></Link>
      </section>

      <div className="rewards-top-grid">
        <section className="side-card streak-card-large">
          <div className="side-card-head">
            <span className="side-card-icon warm"><Flame size={18} /></span>
            <span>This week's rhythm</span>
            <span className="streak-length">{data.streak.current}-day streak</span>
          </div>
          <div className="streak-week">
            {streakDays.map((day) => (
              <div key={day.key} className={cx("streak-day", day.active && "is-active", day.today && "is-today")}>
                <span>{day.label}</span>
                <i>{day.active ? <Check size={14} /> : <span />}</i>
                <small>{day.today ? "Today" : new Date(`${day.key}T12:00:00`).getDate()}</small>
              </div>
            ))}
          </div>
          <p>
            {data.streak.activeToday
              ? "You have already added useful work today. The streak is safe."
              : "One useful observation or restoration note keeps the streak alive. Quality matters more than frequency."}
          </p>
          <div className="streak-meta">
            <span>Longest streak <strong>{data.streak.longest} {data.streak.longest === 1 ? "day" : "days"}</strong></span>
            <Link to="/scan" className="text-link small">Add today's check <ChevronRight size={13} /></Link>
          </div>
        </section>

        {data.activeChallenge ? (
          <ChallengeCard challenge={data.activeChallenge} featured />
        ) : (
          <EmptyState icon={Trophy} title="No active challenge" description="New seasonal challenges appear as the pilot grows." />
        )}
      </div>

      <section className="rewards-section" id="missions">
        <SectionHeading
          title="Missions that move the work forward"
          description="Each mission rewards a verified, useful contribution — never the volume of reports."
          action={<Link to="/my-trees" className="text-link">See your trees <ChevronRight size={14} /></Link>}
        />
        <div className="mission-grid">
          {data.missions.map((mission) => <MissionCard key={mission.id} mission={mission} />)}
        </div>
      </section>

      <section className="rewards-section">
        <SectionHeading
          title="Challenges & school leaderboards"
          description="Team progress is built from the same verified actions. Everyone can see how the totals are earned."
          action={<span className="verified-pill"><ShieldCheck size={14} /> Verified actions only</span>}
        />
        <div className="challenge-grid">
          {data.challenges.map((challenge) => <ChallengeCard key={challenge.id} challenge={challenge} />)}
        </div>
      </section>

      <div className="rewards-two-col">
        <section className="rewards-section">
          <SectionHeading
            title="Badge cabinet"
            description={`${earnedBadges} of ${data.badges.length} earned. Badges mark sustained, useful participation.`}
          />
          <div className="badge-grid">
            {data.badges.map((badge) => <BadgeTile key={badge.id} badge={badge} />)}
          </div>
        </section>

        <section className="rewards-section">
          <SectionHeading
            title="Leaderboard"
            description="Ranked by trust points from verified contributions."
            action={
              <div className="segmented-control small">
                <button type="button" className={board === "people" ? "is-active" : ""} onClick={() => setBoard("people")}>People</button>
                <button type="button" className={board === "teams" ? "is-active" : ""} onClick={() => setBoard("teams")}>Schools</button>
              </div>
            }
          />
          <div className="leaderboard-card">
            <div className="leaderboard-head">
              <span>{board === "people" ? "Community steward" : "School club"}</span>
              <span>Points</span>
            </div>
            {board === "people" ? (
              data.leaderboards.people.map((person) => (
                <div className="leaderboard-row" key={person.id}>
                  <span className={cx("leaderboard-rank", person.rank <= 3 && "is-top")}>
                    {person.rank === 1 ? <Crown size={15} /> : person.rank}
                  </span>
                  <Avatar name={person.name} color={person.avatarColor} size="sm" />
                  <div className="leaderboard-person">
                    <strong>{person.name}</strong>
                    <span>{person.teamName || "Independent steward"} · {person.badgeCount} badge{person.badgeCount === 1 ? "" : "s"}</span>
                  </div>
                  <strong className="leaderboard-points">{person.points.toLocaleString()}</strong>
                </div>
              ))
            ) : (
              data.leaderboards.teams.map((team) => (
                <div className="leaderboard-row" key={team.id}>
                  <span className={cx("leaderboard-rank", team.rank <= 3 && "is-top")}>
                    {team.rank === 1 ? <Crown size={15} /> : team.rank}
                  </span>
                  <span className="team-mark" style={{ background: team.color }}>{team.name.charAt(0)}</span>
                  <div className="leaderboard-person">
                    <strong>{team.name}</strong>
                    <span>{team.school || "Pilot school club"} · {team.members} members</span>
                  </div>
                  <strong className="leaderboard-points">{team.points.toLocaleString()}</strong>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <section className="rewards-section">
        <SectionHeading
          title="How points work"
          description="A transparent ledger: what earned points, when, and whether it was verified."
          action={<span className="points-note"><Gift size={14} /> No points for unverified reports</span>}
        />
        <div className="points-layout">
          <div className="points-rules-card">
            <h3>Point values</h3>
            <div className="points-rules">
              {data.pointRules.map((rule) => (
                <div className="points-rule" key={rule.action}>
                  <span><Medal size={15} /> {rule.label}</span>
                  <strong>+{rule.points}</strong>
                </div>
              ))}
            </div>
            <p className="points-rules-note">
              <ShieldCheck size={15} /> Reports are reviewed before they count. Confirmed EAB is never a points race, and unverified reports are never rewarded.
            </p>
          </div>

          <div className="points-ledger-card">
            <div className="points-ledger-head">
              <h3>Recent points activity</h3>
              <span>{data.ledger.length} entries</span>
            </div>
            {data.ledger.length ? (
              <div className="points-ledger">
                {data.ledger.map((entry) => (
                  <div className="points-ledger-row" key={entry.id}>
                    <span className="ledger-icon">{entry.verified ? <BadgeCheck size={16} /> : <Leaf size={16} />}</span>
                    <div>
                      <strong>{entry.label}</strong>
                      <span>{relativeTime(entry.createdAt)} · {entry.verified ? "Verified" : "Community action"}</span>
                    </div>
                    <strong className="ledger-points">+{entry.points}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={Gift} title="No points yet" description="Add your first useful observation to open the ledger." />
            )}
          </div>
        </div>
      </section>

      <div className="rewards-honesty">
        <ShieldCheck size={20} />
        <div>
          <strong>What we deliberately do not reward</strong>
          <p>Submitting an infestation report, adding a photo without context, or repeating the same observation does not earn points. Trust is the point.</p>
        </div>
        <Link to="/profile" className="text-link small">Review your account <ChevronRight size={14} /></Link>
      </div>
    </div>
  );
}
